import { describe, it, expect, beforeEach } from "vitest";
import { stringAsciiCV, uintCV, tupleCV, intCV } from "@stacks/transactions";

const ERR_NOT_AUTHORIZED = 100;
const ERR_INVALID_VEHICLE = 101;
const ERR_INVALID_TIME = 102;
const ERR_INVALID_PRICE = 103;
const ERR_VEHICLE_UNAVAILABLE = 104;
const ERR_BOOKING_NOT_FOUND = 105;
const ERR_INVALID_STATUS = 106;
const ERR_ESCROW_FAILURE = 107;
const ERR_ALREADY_CANCELLED = 108;
const ERR_INVALID_DURATION = 109;
const ERR_INVALID_LOCATION = 110;
const ERR_INVALID_DEPOSIT = 111;
const ERR_USER_NOT_VERIFIED = 112;
const ERR_BOOKING_EXPIRED = 113;
const ERR_INVALID_CANCELLATION_FEE = 114;

interface Booking {
  vehicleId: string;
  renter: string;
  owner: string;
  startTime: number;
  endTime: number;
  price: number;
  deposit: number;
  status: string;
  location: string;
  timestamp: number;
}

interface Location {
  latitude: number;
  longitude: number;
}

interface Result<T> {
  ok: boolean;
  value: T;
}

class BookingManagerMock {
  state: {
    nextBookingId: number;
    cancellationFee: number;
    platformFee: number;
    maxBookingDuration: number;
    bookings: Map<number, Booking>;
    bookingLocations: Map<number, Location>;
  } = {
    nextBookingId: 0,
    cancellationFee: 500,
    platformFee: 1000,
    maxBookingDuration: 604800,
    bookings: new Map(),
    bookingLocations: new Map(),
  };
  blockHeight: number = 1000;
  caller: string = "ST1RENTER";
  vehicleRegistry: Map<string, { owner: string; price: number; available: boolean }> = new Map();
  verificationService: Set<string> = new Set(["ST1RENTER"]);
  escrowPayments: Array<{ bookingId: number; price: number; deposit: number; renter: string }> = [];

  constructor() {
    this.vehicleRegistry.set("veh-123", { owner: "ST1OWNER", price: 10000, available: true });
  }

  reset() {
    this.state = {
      nextBookingId: 0,
      cancellationFee: 500,
      platformFee: 1000,
      maxBookingDuration: 604800,
      bookings: new Map(),
      bookingLocations: new Map(),
    };
    this.blockHeight = 1000;
    this.caller = "ST1RENTER";
    this.vehicleRegistry.set("veh-123", { owner: "ST1OWNER", price: 10000, available: true });
    this.verificationService = new Set(["ST1RENTER"]);
    this.escrowPayments = [];
  }

  getVehicle(vehicleId: string): Result<{ owner: string; price: number }> {
    const vehicle = this.vehicleRegistry.get(vehicleId);
    return vehicle ? { ok: true, value: vehicle } : { ok: false, value: ERR_INVALID_VEHICLE };
  }

  isUserVerified(principal: string): Result<boolean> {
    return { ok: true, value: this.verificationService.has(principal) };
  }

  depositFunds(bookingId: number, price: number, deposit: number, renter: string): Result<boolean> {
    this.escrowPayments.push({ bookingId, price, deposit, renter });
    return { ok: true, value: true };
  }

  refundDeposit(bookingId: number, renter: string, fee: number): Result<boolean> {
    const payment = this.escrowPayments.find(p => p.bookingId === bookingId);
    return payment ? { ok: true, value: true } : { ok: false, value: ERR_ESCROW_FAILURE };
  }

  createBooking(
    vehicleId: string,
    startTime: number,
    endTime: number,
    price: number,
    deposit: number,
    latitude: number,
    longitude: number
  ): Result<number> {
    if (!this.vehicleRegistry.has(vehicleId)) return { ok: false, value: ERR_INVALID_VEHICLE };
    if (!this.verificationService.has(this.caller)) return { ok: false, value: ERR_USER_NOT_VERIFIED };
    if (startTime < this.blockHeight || endTime <= startTime || endTime - startTime > this.state.maxBookingDuration) {
      return { ok: false, value: ERR_INVALID_TIME };
    }
    if (deposit <= 0) return { ok: false, value: ERR_INVALID_DEPOSIT };
    if (latitude < -90000000 || latitude > 90000000 || longitude < -180000000 || longitude > 180000000) {
      return { ok: false, value: ERR_INVALID_LOCATION };
    }
    const vehicle = this.vehicleRegistry.get(vehicleId)!;
    if (price !== vehicle.price) return { ok: false, value: ERR_INVALID_PRICE };
    if (!vehicle.available) return { ok: false, value: ERR_VEHICLE_UNAVAILABLE };
    const bookingId = this.state.nextBookingId;
    this.state.bookings.set(bookingId, {
      vehicleId,
      renter: this.caller,
      owner: vehicle.owner,
      startTime,
      endTime,
      price,
      deposit,
      status: "pending",
      location: `${latitude},${longitude}`,
      timestamp: this.blockHeight,
    });
    this.state.bookingLocations.set(bookingId, { latitude, longitude });
    this.escrowPayments.push({ bookingId, price, deposit, renter: this.caller });
    this.state.nextBookingId++;
    return { ok: true, value: bookingId };
  }

  confirmBooking(bookingId: number): Result<boolean> {
    const booking = this.state.bookings.get(bookingId);
    if (!booking) return { ok: false, value: ERR_BOOKING_NOT_FOUND };
    if (this.caller !== booking.owner) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (booking.status !== "pending") return { ok: false, value: ERR_INVALID_STATUS };
    this.state.bookings.set(bookingId, { ...booking, status: "confirmed" });
    return { ok: true, value: true };
  }

  cancelBooking(bookingId: number): Result<boolean> {
    const booking = this.state.bookings.get(bookingId);
    if (!booking) return { ok: false, value: ERR_BOOKING_NOT_FOUND };
    if (this.caller !== booking.renter && this.caller !== booking.owner) return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (booking.status === "cancelled") return { ok: false, value: ERR_ALREADY_CANCELLED };
    if (this.blockHeight >= booking.startTime) return { ok: false, value: ERR_BOOKING_EXPIRED };
    this.state.bookings.set(bookingId, { ...booking, status: "cancelled" });
    return { ok: true, value: true };
  }

  setCancellationFee(newFee: number): Result<boolean> {
    if (this.caller !== "ST1CONTRACT") return { ok: false, value: ERR_NOT_AUTHORIZED };
    if (newFee < 0) return { ok: false, value: ERR_INVALID_CANCELLATION_FEE };
    this.state.cancellationFee = newFee;
    return { ok: true, value: true };
  }

  getBooking(bookingId: number): Booking | null {
    return this.state.bookings.get(bookingId) || null;
  }

  getBookingLocation(bookingId: number): Location | null {
    return this.state.bookingLocations.get(bookingId) || null;
  }

  getBookingCount(): Result<number> {
    return { ok: true, value: this.state.nextBookingId };
  }
}

describe("BookingManager", () => {
  let contract: BookingManagerMock;

  beforeEach(() => {
    contract = new BookingManagerMock();
    contract.reset();
  });

  it("creates a booking successfully", () => {
    const result = contract.createBooking("veh-123", 1001, 1002, 10000, 5000, 40000000, -74000000);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(0);
    const booking = contract.getBooking(0);
    expect(booking).toEqual({
      vehicleId: "veh-123",
      renter: "ST1RENTER",
      owner: "ST1OWNER",
      startTime: 1001,
      endTime: 1002,
      price: 10000,
      deposit: 5000,
      status: "pending",
      location: "40000000,-74000000",
      timestamp: 1000,
    });
    const location = contract.getBookingLocation(0);
    expect(location).toEqual({ latitude: 40000000, longitude: -74000000 });
    expect(contract.escrowPayments).toEqual([{ bookingId: 0, price: 10000, deposit: 5000, renter: "ST1RENTER" }]);
  });

  it("rejects booking for unverified user", () => {
    contract.verificationService.clear();
    const result = contract.createBooking("veh-123", 1001, 1002, 10000, 5000, 40000000, -74000000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_USER_NOT_VERIFIED);
  });

  it("rejects booking for invalid vehicle", () => {
    const result = contract.createBooking("veh-999", 1001, 1002, 10000, 5000, 40000000, -74000000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_VEHICLE);
  });

  it("rejects booking with invalid time", () => {
    const result = contract.createBooking("veh-123", 999, 1000, 10000, 5000, 40000000, -74000000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_TIME);
  });

  it("rejects booking with invalid price", () => {
    const result = contract.createBooking("veh-123", 1001, 1002, 20000, 5000, 40000000, -74000000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_PRICE);
  });

  it("rejects booking with invalid deposit", () => {
    const result = contract.createBooking("veh-123", 1001, 1002, 10000, 0, 40000000, -74000000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_DEPOSIT);
  });

  it("rejects booking with invalid location", () => {
    const result = contract.createBooking("veh-123", 1001, 1002, 10000, 5000, 90000001, -74000000);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_LOCATION);
  });

  it("confirms booking successfully", () => {
    contract.createBooking("veh-123", 1001, 1002, 10000, 5000, 40000000, -74000000);
    contract.caller = "ST1OWNER";
    const result = contract.confirmBooking(0);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const booking = contract.getBooking(0);
    expect(booking?.status).toBe("confirmed");
  });

  it("rejects confirm by non-owner", () => {
    contract.createBooking("veh-123", 1001, 1002, 10000, 5000, 40000000, -74000000);
    contract.caller = "ST2FAKE";
    const result = contract.confirmBooking(0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("cancels booking successfully", () => {
    contract.createBooking("veh-123", 1001, 1002, 10000, 5000, 40000000, -74000000);
    const result = contract.cancelBooking(0);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    const booking = contract.getBooking(0);
    expect(booking?.status).toBe("cancelled");
  });

  it("rejects cancel by unauthorized user", () => {
    contract.createBooking("veh-123", 1001, 1002, 10000, 5000, 40000000, -74000000);
    contract.caller = "ST2FAKE";
    const result = contract.cancelBooking(0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_NOT_AUTHORIZED);
  });

  it("rejects cancel for already cancelled booking", () => {
    contract.createBooking("veh-123", 1001, 1002, 10000, 5000, 40000000, -74000000);
    contract.cancelBooking(0);
    const result = contract.cancelBooking(0);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_ALREADY_CANCELLED);
  });

  it("sets cancellation fee successfully", () => {
    contract.caller = "ST1CONTRACT";
    const result = contract.setCancellationFee(1000);
    expect(result.ok).toBe(true);
    expect(result.value).toBe(true);
    expect(contract.state.cancellationFee).toBe(1000);
  });

  it("rejects invalid cancellation fee", () => {
    contract.caller = "ST1CONTRACT";
    const result = contract.setCancellationFee(-1);
    expect(result.ok).toBe(false);
    expect(result.value).toBe(ERR_INVALID_CANCELLATION_FEE);
  });

  it("returns correct booking count", () => {
    contract.createBooking("veh-123", 1001, 1002, 10000, 5000, 40000000, -74000000);
    contract.createBooking("veh-123", 1003, 1004, 10000, 5000, 40000000, -74000000);
    const result = contract.getBookingCount();
    expect(result.ok).toBe(true);
    expect(result.value).toBe(2);
  });
});