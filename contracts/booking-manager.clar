(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-VEHICLE u101)
(define-constant ERR-INVALID-TIME u102)
(define-constant ERR-INVALID-PRICE u103)
(define-constant ERR-VEHICLE-UNAVAILABLE u104)
(define-constant ERR-BOOKING-NOT-FOUND u105)
(define-constant ERR-INVALID-STATUS u106)
(define-constant ERR-ESCROW-FAILURE u107)
(define-constant ERR-ALREADY-CANCELLED u108)
(define-constant ERR-INVALID-DURATION u109)
(define-constant ERR-INVALID-LOCATION u110)
(define-constant ERR-INVALID-DEPOSIT u111)
(define-constant ERR-USER-NOT-VERIFIED u112)
(define-constant ERR-BOOKING-EXPIRED u113)
(define-constant ERR-INVALID-CANCELLATION-FEE u114)

(define-data-var next-booking-id uint u0)
(define-data-var cancellation-fee uint u500)
(define-data-var platform-fee uint u1000)
(define-data-var max-booking-duration uint u604800)

(define-map bookings
  { booking-id: uint }
  {
    vehicle-id: (string-ascii 64),
    renter: principal,
    owner: principal,
    start-time: uint,
    end-time: uint,
    price: uint,
    deposit: uint,
    status: (string-ascii 20),
    location: (string-ascii 100),
    timestamp: uint
  }
)

(define-map booking-locations
  { booking-id: uint }
  { latitude: int, longitude: int }
)

(define-read-only (get-booking (booking-id uint))
  (map-get? bookings { booking-id: booking-id })
)

(define-read-only (get-booking-location (booking-id uint))
  (map-get? booking-locations { booking-id: booking-id })
)

(define-read-only (get-booking-count)
  (ok (var-get next-booking-id))
)

(define-read-only (is-vehicle-available (vehicle-id (string-ascii 64)) (start-time uint) (end-time uint))
  (let
    (
      (bookings-list (filter (lambda (booking) (is-eq (get vehicle-id booking) vehicle-id)) (map-get? bookings)))
      (overlaps (filter (lambda (booking)
        (and
          (>= end-time (get start-time booking))
          (<= start-time (get end-time booking))
          (not (is-eq (get status booking) "cancelled"))
        )
      ) bookings-list))
    )
    (ok (is-none overlaps))
  )
)

(define-private (validate-vehicle (vehicle-id (string-ascii 64)))
  (contract-call? .vehicle-registry get-vehicle vehicle-id)
)

(define-private (validate-time (start-time uint) (end-time uint))
  (if (and (>= start-time block-height) (> end-time start-time) (<= (- end-time start-time) (var-get max-booking-duration)))
    (ok true)
    (err ERR-INVALID-TIME)
  )
)

(define-private (validate-price (price uint) (vehicle-id (string-ascii 64)))
  (let
    (
      (vehicle-price (contract-call? .vehicle-registry get-vehicle-price vehicle-id))
    )
    (if (is-eq price (unwrap! vehicle-price (err ERR-INVALID-VEHICLE))) (ok true) (err ERR-INVALID-PRICE))
  )
)

(define-private (validate-deposit (deposit uint))
  (if (> deposit u0) (ok true) (err ERR-INVALID-DEPOSIT))
)

(define-private (validate-location (latitude int) (longitude int))
  (if (and (>= latitude -90000000) (<= latitude 90000000) (>= longitude -180000000) (<= longitude 180000000))
    (ok true)
    (err ERR-INVALID-LOCATION)
  )
)

(define-public (create-booking (vehicle-id (string-ascii 64)) (start-time uint) (end-time uint) (price uint) (deposit uint) (latitude int) (longitude int))
  (let
    (
      (booking-id (var-get next-booking-id))
      (vehicle-owner (unwrap! (contract-call? .vehicle-registry get-vehicle-owner vehicle-id) (err ERR-INVALID-VEHICLE)))
      (is-verified-renter (contract-call? .verification-service is-user-verified tx-sender))
    )
    (asserts! is-verified-renter (err ERR-USER-NOT-VERIFIED))
    (try! (validate-vehicle vehicle-id))
    (try! (validate-time start-time end-time))
    (try! (validate-price price vehicle-id))
    (try! (validate-deposit deposit))
    (try! (validate-location latitude longitude))
    (asserts! (unwrap! (is-vehicle-available vehicle-id start-time end-time) (err ERR-VEHICLE-UNAVAILABLE)) (err ERR-VEHICLE-UNAVAILABLE))
    (try! (contract-call? .escrow-payment deposit-funds booking-id price deposit tx-sender))
    (map-set bookings
      { booking-id: booking-id }
      {
        vehicle-id: vehicle-id,
        renter: tx-sender,
        owner: vehicle-owner,
        start-time: start-time,
        end-time: end-time,
        price: price,
        deposit: deposit,
        status: "pending",
        location: (concat (int-to-ascii latitude) "," (int-to-ascii longitude)),
        timestamp: block-height
      }
    )
    (map-set booking-locations { booking-id: booking-id } { latitude: latitude, longitude: longitude })
    (var-set next-booking-id (+ booking-id u1))
    (print { event: "booking-created", booking-id: booking-id })
    (ok booking-id)
  )
)

(define-public (confirm-booking (booking-id uint))
  (let
    (
      (booking (unwrap! (map-get? bookings { booking-id: booking-id }) (err ERR-BOOKING-NOT-FOUND)))
      (vehicle-owner (unwrap! (contract-call? .vehicle-registry get-vehicle-owner (get vehicle-id booking)) (err ERR-INVALID-VEHICLE)))
    )
    (asserts! (is-eq tx-sender vehicle-owner) (err ERR-NOT-AUTHORIZED))
    (asserts! (is-eq (get status booking) "pending") (err ERR-INVALID-STATUS))
    (map-set bookings
      { booking-id: booking-id }
      (merge booking { status: "confirmed" })
    )
    (print { event: "booking-confirmed", booking-id: booking-id })
    (ok true)
  )
)

(define-public (cancel-booking (booking-id uint))
  (let
    (
      (booking (unwrap! (map-get? bookings { booking-id: booking-id }) (err ERR-BOOKING-NOT-FOUND)))
    )
    (asserts! (or (is-eq tx-sender (get renter booking)) (is-eq tx-sender (get owner booking))) (err ERR-NOT-AUTHORIZED))
    (asserts! (not (is-eq (get status booking) "cancelled")) (err ERR-ALREADY-CANCELLED))
    (asserts! (>= block-height (get start-time booking)) (err ERR-BOOKING-EXPIRED))
    (try! (contract-call? .escrow-payment refund-deposit booking-id (get renter booking) (var-get cancellation-fee)))
    (map-set bookings
      { booking-id: booking-id }
      (merge booking { status: "cancelled" })
    )
    (print { event: "booking-cancelled", booking-id: booking-id })
    (ok true)
  )
)

(define-public (set-cancellation-fee (new-fee uint))
  (begin
    (asserts! (is-eq tx-sender (contract-caller)) (err ERR-NOT-AUTHORIZED))
    (asserts! (>= new-fee u0) (err ERR-INVALID-CANCELLATION-FEE))
    (var-set cancellation-fee new-fee)
    (ok true)
  )
)