# 🚗 Decentralized Peer-to-Peer Car-Sharing Marketplace

Welcome to a trustless, blockchain-powered platform for renting cars directly from owners! Built on the Stacks blockchain using Clarity smart contracts, this project eliminates middlemen, secures bookings with smart contracts, and ensures transparent payments and reviews for a seamless sharing economy experience.

## ✨ Features

🔐 **Blockchain-Secured Bookings**: Immutable reservations with automatic enforcement.  
💳 **Escrow Payments**: Funds held securely until trip completion.  
🆔 **User & Vehicle Verification**: KYC and vehicle details verified on-chain.  
📅 **Flexible Scheduling**: Easy booking with availability calendars.  
⭐ **Review System**: Post-trip ratings and feedback for trust-building.  
⚖️ **Dispute Resolution**: On-chain arbitration for fair outcomes.  
📍 **Geofenced Rentals**: Optional location-based restrictions for security.  
💰 **Transparent Pricing**: Dynamic but verifiable rates without surge manipulation.

## 🛠 How It Works

**For Car Owners**  
- Register your profile and vehicle using `user-registry` and `vehicle-registry`.  
- Set availability, pricing, and rules via `booking-manager`.  
- Receive escrowed funds upon successful trip completion through `escrow-payment`.  
- Leave reviews for renters to build reputation.

**For Renters**  
- Register and verify your identity with `user-registry`.  
- Browse verified vehicles and book via `booking-manager`.  
- Pay into escrow and access the car upon approval.  
- Rate the owner and vehicle post-trip using `review-system`.

**For Arbitrators**  
- Verified third parties resolve disputes via `dispute-resolution` with on-chain voting or evidence submission.

That's it! Peer-to-peer sharing made secure and efficient.

## 📜 Smart Contracts

1. **user-registry.clar**  
   Registers users (owners/renters) with profiles, verification status, and reputation scores.  

2. **vehicle-registry.clar**  
   Registers vehicles with details like VIN hash, photos (IPFS links), insurance proof, and availability status.  

3. **booking-manager.clar**  
   Handles booking creation, availability checks, and reservation confirmations with timestamps.  

4. **escrow-payment.clar**  
   Manages secure payments: deposits into escrow, releases upon completion, or refunds on cancellation/dispute.  

5. **review-system.clar**  
   Enables mutual reviews post-trip, calculating reputation scores based on ratings.  

6. **dispute-resolution.clar**  
   Facilitates dispute filing, evidence submission, and resolution with multi-sig or oracle-based decisions.  

7. **verification-service.clar**  
   Verifies user IDs, driving records, and vehicle insurance via oracle integrations or hashes.  

8. **pricing-log.clar**  
   Logs all pricing data immutably to ensure transparency and prevent manipulation.

## 🚀 Why This Matters

- **Problem Solved**: Traditional car-sharing platforms charge high fees (20-30%), lack transparency in disputes, and centralize trust. Data breaches and unfair cancellations are common.  
- **Solution**: This decentralized marketplace reduces costs, secures bookings on-chain, and empowers users with verifiable reviews and automated payments. It fosters a global sharing economy with built-in trust mechanisms.

## 🛠 Setup and Deployment

1. **Install Prerequisites**:  
   - Clarity SDK for Stacks development.  
   - Stacks testnet access for deployment.

2. **Deploy Contracts**:  
   - Deploy in sequence:  
     1. `user-registry.clar`  
     2. `vehicle-registry.clar`  
     3. `verification-service.clar`  
     4. `booking-manager.clar`  
     5. `escrow-payment.clar`  
     6. `review-system.clar`  
     7. `dispute-resolution.clar`  
     8. `pricing-log.clar`

3. **Interact with Contracts**:  
   - Use Stacks CLI or a DApp frontend.  
   - Example: Book a car with `(booking-manager/create-booking {vehicle-id: "veh-123", start-time: 1234567890, end-time: 1234567890, price: u10000})`.

## 🔐 Security Features

- **Immutable Bookings**: Once confirmed, reservations can't be altered without consensus.  
- **Escrow Safeguards**: Payments only release on mutual agreement or resolution.  
- **Reputation Incentives**: Low-rated users face higher deposits or restrictions.  
- **Oracle Integration**: For off-chain verifications like GPS or insurance status.

## 🌟 Example Workflow

1. Owner registers vehicle via `vehicle-registry` and sets availability in `booking-manager`.  
2. Renter searches, verifies eligibility with `verification-service`, and books via `booking-manager`, paying into `escrow-payment`.  
3. Trip completes; funds release, and both parties review via `review-system`.  
4. If issues arise, file a dispute in `dispute-resolution` with evidence from `pricing-log`.  
5. Reputation updates automatically for future trust.

## 📝 Future Enhancements

- Integrate with IPFS for vehicle photos and documents.  
- Add NFT-based vehicle ownership proofs.  
- Support multi-chain payments (e.g., BTC via Stacks).  
- AI-driven matching for renters and owners.

## 🧑‍💻 Contributing

Fork the repo, dive into the contracts, and submit PRs! Let's drive the future of mobility together.

