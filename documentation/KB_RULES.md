# Knowledge Base Rule Documentation

58 rules (47 scoring, 11 derivation). Thresholds: Suspicious at 35, High Risk at 65. CF below zero is evidence of a genuine message.

### D01 Derive: brand claim

- **Category / group:** Derived signals / DERIVE
- **Type:** derivation
- **Priority / specificity:** 100 / 5
- **CF:** not applicable
- **Description:** The message names M-Pesa, Safaricom, Fuliza or another financial brand (or an obfuscated spelling of one).
- **Explanation shown to users:** A financial brand is referenced, so the message may be presenting itself as coming from that organisation.

```
IF   lex.brand_mpesa >= 0.6 OR lex.brand_safaricom >= 0.6 OR lex.brand_fuliza >= 0.6 OR lex.brand_bank >= 0.6 OR struct.obfuscated_brand
THEN ASSERT {"signal.brand_claim":true}
```

### D02 Derive: unofficial origin

- **Category / group:** Derived signals / DERIVE
- **Type:** derivation
- **Priority / specificity:** 100 / 2
- **CF:** not applicable
- **Description:** A sender was supplied and it is not on the official sender reference list.
- **Explanation shown to users:** The sender identifier is not an official M-Pesa or Safaricom sender ID.

```
IF   sender.known AND NOT sender.official
THEN ASSERT {"signal.unofficial_origin":true}
```

### D03 Derive: security advice

- **Category / group:** Derived signals / DERIVE
- **Type:** derivation
- **Priority / specificity:** 110 / 1
- **CF:** not applicable
- **Description:** The message contains an anti-fraud warning such as 'never share your PIN'.
- **Explanation shown to users:** Warning language (for example 'we will never ask for your PIN') indicates safety advice rather than a request.

```
IF   lex.warning >= 0.6
THEN ASSERT {"signal.security_advice":true}
```

### D04 Derive: credential request

- **Category / group:** Derived signals / DERIVE
- **Type:** derivation
- **Priority / specificity:** 100 / 6
- **CF:** not applicable
- **Description:** A PIN, OTP or confidential item is mentioned together with an action verb asking the reader to provide it.
- **Explanation shown to users:** The message asks the reader to supply a confidential credential.

```
IF   ((lex.pin >= 0.6 OR lex.otp >= 0.6 OR lex.confidential >= 0.7)) AND ((lex.credential_verb >= 0.4 OR lex.verify >= 0.6)) AND NOT signal.security_advice
THEN ASSERT {"signal.credential_request":true}
```

### D05 Derive: callback request

- **Category / group:** Derived signals / DERIVE
- **Type:** derivation
- **Priority / specificity:** 100 / 1
- **CF:** not applicable
- **Description:** An unofficial telephone number appears in a calling or contacting context.
- **Explanation shown to users:** The reader is asked to contact a number that is not on the official reference list.

```
IF   ent.phone_callback_count >= 1
THEN ASSERT {"signal.callback_request":true}
```

### D06 Derive: payment demand

- **Category / group:** Derived signals / DERIVE
- **Type:** derivation
- **Priority / specificity:** 100 / 6
- **CF:** not applicable
- **Description:** Payment or fee language appears together with a payment destination or amount.
- **Explanation shown to users:** The reader is asked to send money to a specified destination.

```
IF   ((lex.payment_request >= 0.5 OR lex.fee >= 0.5)) AND ((ent.paybill_count >= 1 OR ent.till_count >= 1 OR ent.phone_count >= 1 OR ent.amount_count >= 1))
THEN ASSERT {"signal.payment_demand":true}
```

### D07 Derive: pressure

- **Category / group:** Derived signals / DERIVE
- **Type:** derivation
- **Priority / specificity:** 100 / 3
- **CF:** not applicable
- **Description:** Fuzzy urgency and coercion indicate high pressure on the reader.
- **Explanation shown to users:** Urgency and coercion language is strong enough to count as pressure tactics.

```
IF   fuzzy.pressure >= 0.6 OR fuzzy.urgency >= 0.5 AND fuzzy.coercion >= 0.4
THEN ASSERT {"signal.pressure":true}
```

### D08 Derive: confirmation-like text

- **Category / group:** Derived signals / DERIVE
- **Type:** derivation
- **Priority / specificity:** 100 / 4
- **CF:** not applicable
- **Description:** The message imitates an M-Pesa confirmation (complete template, or valid code with confirmation wording and an amount).
- **Explanation shown to users:** The text is shaped like an M-Pesa transaction confirmation.

```
IF   struct.confirm_complete OR lex.genuine_marker >= 0.5 AND ent.txn_valid_count >= 1 AND ent.amount_count >= 1
THEN ASSERT {"signal.confirmation_like":true}
```

### D09 Derive: mistaken-transfer claim

- **Category / group:** Derived signals / DERIVE
- **Type:** derivation
- **Priority / specificity:** 100 / 2
- **CF:** not applicable
- **Description:** The sender claims money was sent by mistake and asks for it back.
- **Explanation shown to users:** A mistaken-payment story combined with a request to return funds is the core of the reversal scam.

```
IF   lex.mistaken >= 0.5 AND lex.reversal_request >= 0.5
THEN ASSERT {"signal.mistaken_transfer_claim":true}
```

### D10 Derive: account threat

- **Category / group:** Derived signals / DERIVE
- **Type:** derivation
- **Priority / specificity:** 100 / 2
- **CF:** not applicable
- **Description:** The message threatens suspension, blocking or similar consequences.
- **Explanation shown to users:** The reader is threatened with loss of service or legal consequences.

```
IF   lex.suspension >= 0.6 OR lex.threat >= 0.7
THEN ASSERT {"signal.account_threat":true}
```

### D11 Derive: prize claim

- **Category / group:** Derived signals / DERIVE
- **Type:** derivation
- **Priority / specificity:** 100 / 1
- **CF:** not applicable
- **Description:** The message announces a prize, reward or lottery win.
- **Explanation shown to users:** Prize or winner language is present.

```
IF   lex.prize >= 0.6
THEN ASSERT {"signal.prize_claim":true}
```

### R01 Official voice from personal mobile number

- **Category / group:** M-Pesa impersonation / IMP
- **Type:** scoring
- **Priority / specificity:** 50 / 3
- **CF:** 0.6
- **Description:** A message that speaks as Safaricom/M-Pesa but is sent from an ordinary personal mobile number.
- **Explanation shown to users:** Official M-Pesa and Safaricom notices are not sent from personal mobile numbers, so an official tone from one is a strong impersonation signal.

```
IF   signal.brand_claim AND sender.personal AND lex.official_voice >= 0.5
THEN CLASSIFY suspicious, CF 0.6
```

### R02 Look-alike sender ID claiming a brand

- **Category / group:** M-Pesa impersonation / IMP
- **Type:** scoring
- **Priority / specificity:** 50 / 2
- **CF:** 0.6
- **Description:** The sender ID closely resembles an official ID without matching it, and the message claims a financial brand.
- **Explanation shown to users:** A sender ID that nearly matches MPESA or SAFARICOM is a common spoofing tactic.

```
IF   sender.mimic AND signal.brand_claim
THEN CLASSIFY suspicious, CF 0.6
```

### R03 Obfuscated brand spelling with a request

- **Category / group:** M-Pesa impersonation / IMP
- **Type:** scoring
- **Priority / specificity:** 50 / 5
- **CF:** 0.6
- **Description:** A brand name is disguised with symbols or digits and combined with official wording, pressure, a callback or a credential request.
- **Explanation shown to users:** Disguising a brand spelling (for example S@faricom) is used to evade filters while still looking official.

```
IF   struct.obfuscated_brand AND ((lex.official_voice >= 0.5 OR signal.pressure OR signal.callback_request OR signal.credential_request))
THEN CLASSIFY suspicious, CF 0.6
```

### R04 Mistaken transfer claim with contact or payment destination

- **Category / group:** Fake transaction reversals / REV
- **Type:** scoring
- **Priority / specificity:** 50 / 4
- **CF:** 0.75
- **Description:** The sender says money was sent by mistake and supplies a phone number, Paybill or Till for the refund.
- **Explanation shown to users:** The classic reversal scam claims a mistaken deposit and asks for the money back to a specified destination.

```
IF   signal.mistaken_transfer_claim AND ((ent.phone_count >= 1 OR ent.paybill_count >= 1 OR ent.till_count >= 1))
THEN CLASSIFY high_risk, CF 0.75
```

### R05 Forged confirmation plus return request from unofficial sender

- **Category / group:** Fake transaction reversals / REV
- **Type:** scoring
- **Priority / specificity:** 50 / 4
- **CF:** 0.85
- **Description:** A confirmation-style text with a mistaken-payment claim and return request, sent from a sender that is not official.
- **Explanation shown to users:** Real M-Pesa confirmations come from the MPESA sender ID and never ask the recipient to send money back.

```
IF   signal.confirmation_like AND signal.mistaken_transfer_claim AND sender.known AND NOT sender.official
THEN CLASSIFY high_risk, CF 0.85
```

### R06 Reversal request under time pressure

- **Category / group:** Fake transaction reversals / REV
- **Type:** scoring
- **Priority / specificity:** 50 / 2
- **CF:** 0.6
- **Description:** A direct request to reverse or return a transaction combined with urgency.
- **Explanation shown to users:** Pushing the reader to reverse a transaction quickly leaves no time to verify.

```
IF   lex.reversal_request >= 0.7 AND fuzzy.urgency >= 0.5
THEN CLASSIFY suspicious, CF 0.6
```

### R07 Code-switched reversal request

- **Category / group:** Fake transaction reversals / REV
- **Type:** scoring
- **Priority / specificity:** 50 / 5
- **CF:** 0.6
- **Description:** Swahili/Sheng and English are mixed in a reversal request that includes a number, pressure or a mistaken-payment claim.
- **Explanation shown to users:** Scammers use local Kiswahili and Sheng phrasing to sound like an ordinary subscriber.

```
IF   struct.mixed_language AND lex.reversal_request >= 0.7 AND ((ent.phone_count >= 1 OR signal.pressure OR lex.mistaken >= 0.5))
THEN CLASSIFY suspicious, CF 0.6
```

### R08 Fuliza limit upgrade requiring a fee

- **Category / group:** Fraudulent Fuliza upgrades / FUL
- **Type:** scoring
- **Priority / specificity:** 50 / 3
- **CF:** 0.88
- **Description:** A Fuliza limit upgrade offer that demands an upfront fee or deposit.
- **Explanation shown to users:** A limit upgrade never requires the customer to pay a fee first.

```
IF   lex.fuliza >= 0.6 AND lex.upgrade >= 0.5 AND lex.fee >= 0.5
THEN CLASSIFY high_risk, CF 0.88
```

### R09 Fuliza upgrade with callback, link or payment destination

- **Category / group:** Fraudulent Fuliza upgrades / FUL
- **Type:** scoring
- **Priority / specificity:** 50 / 7
- **CF:** 0.85
- **Description:** A Fuliza upgrade offer that directs the reader to call a number, open a suspicious link, pay to a Paybill/Till or share credentials.
- **Explanation shown to users:** Fuliza upgrade lures routinely route victims to a fraudster's number, link or payment account.

```
IF   lex.fuliza >= 0.6 AND lex.upgrade >= 0.5 AND ((signal.callback_request OR ent.url_suspicious >= 1 OR signal.credential_request OR ent.paybill_count >= 1 OR ent.till_count >= 1))
THEN CLASSIFY high_risk, CF 0.85
```

### R10 Fuliza upgrade offer from unofficial sender

- **Category / group:** Fraudulent Fuliza upgrades / FUL
- **Type:** scoring
- **Priority / specificity:** 50 / 4
- **CF:** 0.6
- **Description:** A Fuliza upgrade offer whose sender is not official.
- **Explanation shown to users:** Genuine Fuliza notifications are delivered through the official M-Pesa sender ID.

```
IF   lex.fuliza >= 0.6 AND lex.upgrade >= 0.5 AND sender.known AND NOT sender.official
THEN CLASSIFY suspicious, CF 0.6
```

### R11 Customer-care claim with unofficial callback number

- **Category / group:** Fake customer-care numbers / CARE
- **Type:** scoring
- **Priority / specificity:** 50 / 3
- **CF:** 0.6
- **Description:** The message presents itself as customer care and asks the reader to call a number that is not on the official reference list.
- **Explanation shown to users:** Fraudsters publish personal mobile numbers as 'customer care' to take over the conversation.

```
IF   signal.callback_request AND lex.customer_care >= 0.5 AND signal.brand_claim
THEN CLASSIFY suspicious, CF 0.6
```

### R12 Customer-care callback from unofficial sender

- **Category / group:** Fake customer-care numbers / CARE
- **Type:** scoring
- **Priority / specificity:** 50 / 4
- **CF:** 0.8
- **Description:** Customer-care wording and a callback number delivered from a sender that is not official.
- **Explanation shown to users:** Both the sender and the callback number fail the official-source checks.

```
IF   lex.customer_care >= 0.5 AND signal.callback_request AND sender.known AND NOT sender.official
THEN CLASSIFY high_risk, CF 0.8
```

### R13 Brand message demanding a call to a personal number under pressure

- **Category / group:** Fake customer-care numbers / CARE
- **Type:** scoring
- **Priority / specificity:** 50 / 3
- **CF:** 0.6
- **Description:** A brand-bearing message pushes the reader to call an unofficial number while applying pressure.
- **Explanation shown to users:** Urgency plus an unofficial callback number is a social-engineering pattern.

```
IF   signal.brand_claim AND ent.phone_callback_count >= 1 AND signal.pressure
THEN CLASSIFY suspicious, CF 0.6
```

### R14 PIN request in a brand message

- **Category / group:** PIN and OTP harvesting / CRED
- **Type:** scoring (critical)
- **Priority / specificity:** 50 / 3
- **CF:** 0.8
- **Description:** A brand-bearing message that asks the reader to provide or verify their PIN.
- **Explanation shown to users:** M-Pesa and Safaricom state that they never ask customers for their PIN.

```
IF   lex.pin >= 0.6 AND signal.credential_request AND signal.brand_claim
THEN CLASSIFY high_risk, CF 0.8
```

### R15 OTP or verification code request

- **Category / group:** PIN and OTP harvesting / CRED
- **Type:** scoring (critical)
- **Priority / specificity:** 50 / 2
- **CF:** 0.75
- **Description:** The message asks the reader to send or read out a one-time or verification code.
- **Explanation shown to users:** One-time codes authorise transactions or account takeovers and must never be shared.

```
IF   lex.otp >= 0.6 AND signal.credential_request
THEN CLASSIFY high_risk, CF 0.75
```

### R16 Credential request under pressure

- **Category / group:** PIN and OTP harvesting / CRED
- **Type:** scoring (critical)
- **Priority / specificity:** 50 / 2
- **CF:** 0.88
- **Description:** A request for a PIN, OTP or other confidential item combined with urgency or coercion.
- **Explanation shown to users:** Legitimate services do not combine credential requests with threats or deadlines.

```
IF   signal.credential_request AND signal.pressure
THEN CLASSIFY high_risk, CF 0.88
```

### R17 Credential request from unofficial sender

- **Category / group:** Sender identity anomalies / SND
- **Type:** scoring (critical)
- **Priority / specificity:** 50 / 2
- **CF:** 0.85
- **Description:** A credential request delivered by a sender that is not on the official reference list.
- **Explanation shown to users:** A confidential-information request from a non-official sender fails both the content and source checks.

```
IF   signal.credential_request AND signal.unofficial_origin
THEN CLASSIFY high_risk, CF 0.85
```

### R18 USSD string with embedded number or amount

- **Category / group:** Malicious USSD instructions / USSD
- **Type:** scoring (critical)
- **Priority / specificity:** 50 / 4
- **CF:** 0.85
- **Description:** A USSD string that embeds a telephone number or amount, supplied alongside an instruction to dial it.
- **Explanation shown to users:** Dialling a USSD string that contains a stranger's number can transfer money or hand over control of the line.

```
IF   ent.ussd_embedded_number >= 1 AND ((lex.ussd_action >= 0.4 OR signal.brand_claim OR signal.pressure))
THEN CLASSIFY high_risk, CF 0.85
```

### R19 Call-forwarding USSD instruction

- **Category / group:** Malicious USSD instructions / USSD
- **Type:** scoring (critical)
- **Priority / specificity:** 50 / 4
- **CF:** 0.9
- **Description:** A USSD call-forwarding code (for example *21* or **21*) that redirects calls to another number.
- **Explanation shown to users:** Forwarding codes divert calls and verification calls to the attacker.

```
IF   ent.ussd_forwarding >= 1 AND ((lex.ussd_action >= 0.4 OR signal.brand_claim OR signal.pressure))
THEN CLASSIFY high_risk, CF 0.9
```

### R20 Unrecognised USSD code under pressure

- **Category / group:** Malicious USSD instructions / USSD
- **Type:** scoring
- **Priority / specificity:** 50 / 2
- **CF:** 0.6
- **Description:** A USSD code that is not on the reference list of common service menus, delivered with pressure language.
- **Explanation shown to users:** Unfamiliar USSD codes pushed urgently should be verified with the network operator before use.

```
IF   ent.ussd_unknown >= 1 AND signal.pressure
THEN CLASSIFY suspicious, CF 0.6
```

### R21 Advance fee to a Paybill, Till or personal number

- **Category / group:** Suspicious payment requests / PAY
- **Type:** scoring
- **Priority / specificity:** 50 / 8
- **CF:** 0.8
- **Description:** A fee, prize, upgrade or reversal story that ends with a request to pay to a Paybill, Till or personal mobile number.
- **Explanation shown to users:** Requiring payment before delivering a benefit is the signature of advance-fee fraud.

```
IF   signal.payment_demand AND ((ent.paybill_count >= 1 OR ent.till_count >= 1 OR ent.mobile_in_body >= 1)) AND ((lex.fee >= 0.5 OR lex.prize >= 0.5 OR lex.fuliza >= 0.5 OR lex.reversal_request >= 0.5))
THEN CLASSIFY high_risk, CF 0.8
```

### R22 Payment demand to personal mobile number under pressure

- **Category / group:** Suspicious payment requests / PAY
- **Type:** scoring
- **Priority / specificity:** 50 / 3
- **CF:** 0.6
- **Description:** A request to send money to a personal mobile number combined with urgency or coercion.
- **Explanation shown to users:** Urgent requests to pay an individual's number are a frequent scam pattern.

```
IF   lex.payment_request >= 0.5 AND ent.mobile_in_body >= 1 AND signal.pressure
THEN CLASSIFY suspicious, CF 0.6
```

### R23 Code-switched urgency with money request

- **Category / group:** Suspicious payment requests / PAY
- **Type:** scoring
- **Priority / specificity:** 50 / 4
- **CF:** 0.55
- **Description:** Mixed English and Kiswahili/Sheng text applying urgency to a payment or reversal request.
- **Explanation shown to users:** Urgency applied to a money request in conversational language is a manipulation signal.

```
IF   struct.mixed_language AND fuzzy.urgency >= 0.5 AND ((lex.payment_request >= 0.5 OR lex.reversal_request >= 0.5))
THEN CLASSIFY suspicious, CF 0.55
```

### R24 Prize claim requiring payment or contact

- **Category / group:** Suspicious payment requests / PRIZE
- **Type:** scoring
- **Priority / specificity:** 50 / 4
- **CF:** 0.85
- **Description:** A prize or lottery announcement that asks for a payment, fee or callback.
- **Explanation shown to users:** Real prizes do not require the winner to pay or call a personal number first.

```
IF   signal.prize_claim AND ((signal.payment_demand OR signal.callback_request OR lex.fee >= 0.5))
THEN CLASSIFY high_risk, CF 0.85
```

### R25 Prize claim in a brand message

- **Category / group:** Suspicious payment requests / PRIZE
- **Type:** scoring
- **Priority / specificity:** 50 / 2
- **CF:** 0.5
- **Description:** Prize or winner language together with a financial brand.
- **Explanation shown to users:** Unsolicited prize notices that use a brand name are frequently fraudulent.

```
IF   signal.prize_claim AND signal.brand_claim
THEN CLASSIFY suspicious, CF 0.5
```

### R26 Suspicious link in a brand message

- **Category / group:** Fraudulent links / LINK
- **Type:** scoring
- **Priority / specificity:** 50 / 2
- **CF:** 0.8
- **Description:** A link with suspicious characteristics (shortener, unusual TLD, IP host, look-alike domain) in a message that names a brand.
- **Explanation shown to users:** Official links use the organisation's own domain; disguised links lead to credential-stealing pages.

```
IF   ent.url_suspicious >= 1 AND signal.brand_claim
THEN CLASSIFY high_risk, CF 0.8
```

### R27 Shortened link with an action request

- **Category / group:** Fraudulent links / LINK
- **Type:** scoring
- **Priority / specificity:** 50 / 2
- **CF:** 0.6
- **Description:** A URL shortener hides the destination and the message tells the reader to click or open it.
- **Explanation shown to users:** A shortener conceals where the link really goes.

```
IF   ent.url_shortener >= 1 AND lex.link_action >= 0.4
THEN CLASSIFY suspicious, CF 0.6
```

### R28 Look-alike brand domain

- **Category / group:** Fraudulent links / LINK
- **Type:** scoring
- **Priority / specificity:** 50 / 3
- **CF:** 0.85
- **Description:** The domain contains a brand keyword but is not an official domain.
- **Explanation shown to users:** Domains such as safaricom-support.example impersonate the brand without belonging to it.

```
IF   ent.url_lookalike >= 1 AND ((signal.brand_claim OR lex.link_action >= 0.3))
THEN CLASSIFY high_risk, CF 0.85
```

### R29 Verification link on a non-official domain

- **Category / group:** Fraudulent links / LINK
- **Type:** scoring
- **Priority / specificity:** 50 / 4
- **CF:** 0.6
- **Description:** A message asks the reader to click a link to verify, update or log in, and the link is not an official domain.
- **Explanation shown to users:** Account verification through a link in an SMS is a standard phishing lure.

```
IF   ent.url_count >= 1 AND lex.link_action >= 0.5 AND lex.verify >= 0.4 AND ent.url_official == 0
THEN CLASSIFY suspicious, CF 0.6
```

### R30 Suspension threat with a deadline

- **Category / group:** Urgency and coercion / COER
- **Type:** scoring
- **Priority / specificity:** 50 / 2
- **CF:** 0.6
- **Description:** The message threatens suspension or blocking and applies urgency.
- **Explanation shown to users:** Threats with deadlines are designed to stop the reader from checking the claim.

```
IF   signal.account_threat AND fuzzy.urgency >= 0.5
THEN CLASSIFY suspicious, CF 0.6
```

### R31 High fuzzy pressure (scaled by pressure degree)

- **Category / group:** Urgency and coercion / COER
- **Type:** scoring
- **Priority / specificity:** 50 / 2
- **CF:** 0.6
- **Description:** Fuzzy coercion and urgency are both high. The Certainty Factor is multiplied by the fuzzy pressure membership.
- **Explanation shown to users:** The degree of pressure itself is evidence of manipulation, scaled by how strong the language is.

```
IF   fuzzy.coercion >= 0.6 AND fuzzy.urgency >= 0.4
THEN CLASSIFY suspicious, CF 0.6
```

### R32 Threat combined with a request for confidential information

- **Category / group:** Urgency and coercion / COER
- **Type:** scoring
- **Priority / specificity:** 50 / 2
- **CF:** 0.8
- **Description:** Threatening language together with a confidential item.
- **Explanation shown to users:** Fear is used to extract confidential information.

```
IF   fuzzy.threat >= 0.5 AND lex.confidential >= 0.6
THEN CLASSIFY high_risk, CF 0.8
```

### R33 Secrecy demand

- **Category / group:** Urgency and coercion / COER
- **Type:** scoring
- **Priority / specificity:** 50 / 4
- **CF:** 0.6
- **Description:** The reader is told not to tell anyone while a brand, credential request or payment demand is present.
- **Explanation shown to users:** Secrecy requests prevent victims from getting a second opinion.

```
IF   lex.secrecy >= 0.6 AND ((signal.brand_claim OR signal.credential_request OR signal.payment_demand))
THEN CLASSIFY suspicious, CF 0.6
```

### R34 Transaction confirmation from a personal mobile number

- **Category / group:** Sender identity anomalies / SND
- **Type:** scoring
- **Priority / specificity:** 50 / 2
- **CF:** 0.6
- **Description:** Text shaped like an M-Pesa confirmation but sent from a personal mobile number instead of the official sender ID.
- **Explanation shown to users:** Genuine M-Pesa confirmations arrive from the MPESA sender ID, not from a personal number.

```
IF   signal.confirmation_like AND sender.personal
THEN CLASSIFY suspicious, CF 0.6
```

### R35 Brand message from personal number with a financial request

- **Category / group:** Sender identity anomalies / SND
- **Type:** scoring
- **Priority / specificity:** 50 / 6
- **CF:** 0.8
- **Description:** A brand-bearing message from a personal mobile number that asks for a reversal, payment, credential or callback.
- **Explanation shown to users:** Financial institutions do not make reversal, payment or credential requests from personal numbers.

```
IF   signal.brand_claim AND sender.personal AND ((lex.reversal_request >= 0.5 OR signal.payment_demand OR signal.credential_request OR signal.callback_request))
THEN CLASSIFY high_risk, CF 0.8
```

### R36 International sender claiming a local brand

- **Category / group:** Sender identity anomalies / SND
- **Type:** scoring
- **Priority / specificity:** 50 / 2
- **CF:** 0.55
- **Description:** A sender with a non-Kenyan international number references M-Pesa, Safaricom or Fuliza.
- **Explanation shown to users:** Kenyan mobile-money notices do not originate from foreign personal numbers.

```
IF   sender.intl AND signal.brand_claim
THEN CLASSIFY suspicious, CF 0.55
```

### R37 Confirmation wording without a valid transaction code

- **Category / group:** Structural anomalies / STRUCT
- **Type:** scoring
- **Priority / specificity:** 50 / 3
- **CF:** 0.6
- **Description:** The text says 'Confirmed' and mentions an amount but has no valid 10-character M-Pesa code.
- **Explanation shown to users:** Every genuine M-Pesa confirmation starts with a 10-character alphanumeric transaction code.

```
IF   struct.confirm_keyword AND ent.amount_count >= 1 AND ent.txn_valid_count == 0
THEN CLASSIFY suspicious, CF 0.6
```

### R38 Generic greeting with a request

- **Category / group:** Structural anomalies / STRUCT
- **Type:** scoring
- **Priority / specificity:** 50 / 5
- **CF:** 0.4
- **Description:** A generic greeting (for example 'Dear customer') followed by a credential, payment or callback request from a non-official sender.
- **Explanation shown to users:** Bulk phishing uses generic greetings because the sender does not know the recipient.

```
IF   struct.generic_greeting AND ((signal.credential_request OR signal.payment_demand OR signal.callback_request)) AND NOT sender.official
THEN CLASSIFY suspicious, CF 0.4
```

### R39 Shouting with pressure

- **Category / group:** Structural anomalies / STRUCT
- **Type:** scoring
- **Priority / specificity:** 50 / 3
- **CF:** 0.4
- **Description:** A high proportion of capital letters, repeated exclamation marks and pressure language.
- **Explanation shown to users:** Alarmist typography adds emotional pressure.

```
IF   struct.caps_ratio >= 0.4 AND struct.exclaim_count >= 2 AND signal.pressure
THEN CLASSIFY suspicious, CF 0.4
```

### R40 High similarity to a known fraud pattern

- **Category / group:** Structural anomalies / SIM
- **Type:** scoring
- **Priority / specificity:** 50 / 7
- **CF:** 0.4
- **Description:** TF-IDF cosine similarity to a fraud prototype is high, clearly exceeds similarity to genuine prototypes, and a contact, link, USSD or payment entity is present.
- **Explanation shown to users:** The wording closely follows a documented fraud template.

```
IF   sim.fraud >= 0.4 AND sim.margin >= 0.15 AND ((ent.phone_count >= 1 OR ent.url_count >= 1 OR ent.ussd_count >= 1 OR ent.paybill_count >= 1 OR ent.till_count >= 1))
THEN CLASSIFY suspicious, CF 0.4
```

### R41 Payment demand tied to a suspicious link

- **Category / group:** Fraudulent links / LINK
- **Type:** scoring
- **Priority / specificity:** 50 / 2
- **CF:** 0.6
- **Description:** The message demands a payment and points to a shortened or otherwise suspicious link.
- **Explanation shown to users:** Asking for a payment and routing the reader through a disguised link is typical of delivery, parcel and prize scams.

```
IF   signal.payment_demand AND ent.url_suspicious >= 1
THEN CLASSIFY suspicious, CF 0.6
```

### R42 Verification request with an unofficial callback number

- **Category / group:** Fake customer-care numbers / CARE
- **Type:** scoring
- **Priority / specificity:** 50 / 2
- **CF:** 0.4
- **Description:** The reader is asked to verify or update account details and to call an unofficial number.
- **Explanation shown to users:** Account verification is not done by calling a number given in an unsolicited SMS.

```
IF   lex.verify >= 0.6 AND signal.callback_request
THEN CLASSIFY suspicious, CF 0.4
```

### L01 Complete confirmation from official sender

- **Category / group:** Legitimacy evidence / LEG
- **Type:** scoring
- **Priority / specificity:** 50 / 4
- **CF:** -0.85
- **Description:** A complete M-Pesa confirmation structure from an official sender with no credential request or reversal demand.
- **Explanation shown to users:** A valid transaction code, amounts, balance and date all follow the genuine confirmation structure and the sender ID is official. Sender IDs can be spoofed, so this lowers risk but does not prove authenticity.

```
IF   struct.confirm_complete AND sender.official AND NOT signal.credential_request AND NOT signal.mistaken_transfer_claim
THEN CLASSIFY legitimate, CF -0.85
```

### L02 Complete confirmation with no sender supplied

- **Category / group:** Legitimacy evidence / LEG
- **Type:** scoring
- **Priority / specificity:** 50 / 5
- **CF:** -0.5
- **Description:** A complete confirmation structure with no red flags when the sender was not provided.
- **Explanation shown to users:** The structure matches a genuine confirmation but the sender could not be checked, so the evidence is weaker.

```
IF   struct.confirm_complete AND sender.unknown AND NOT signal.credential_request AND NOT signal.callback_request AND lex.reversal_request < 0.5
THEN CLASSIFY legitimate, CF -0.5
```

### L03 Anti-fraud security advice

- **Category / group:** Legitimacy evidence / LEG
- **Type:** scoring
- **Priority / specificity:** 50 / 4
- **CF:** -0.5
- **Description:** The message warns the reader not to share their PIN and contains no suspicious contact or link.
- **Explanation shown to users:** Messages that warn against sharing credentials are consistent with genuine safety notices.

```
IF   signal.security_advice AND NOT signal.credential_request AND ent.url_suspicious == 0 AND ent.phone_callback_count == 0
THEN CLASSIFY legitimate, CF -0.5
```

### L04 Official sender with genuine content and no red flags

- **Category / group:** Legitimacy evidence / LEG
- **Type:** scoring
- **Priority / specificity:** 50 / 7
- **CF:** -0.6
- **Description:** Official sender, genuine-notice vocabulary, no pressure and no suspicious entities.
- **Explanation shown to users:** The sender and wording match typical service notices and no manipulation indicators are present.

```
IF   sender.official AND lex.genuine_marker >= 0.5 AND NOT signal.pressure AND ent.url_suspicious == 0 AND ent.phone_callback_count == 0 AND ent.ussd_embedded_number == 0 AND NOT signal.credential_request
THEN CLASSIFY legitimate, CF -0.6
```

### L05 Official sender with an official domain link only

- **Category / group:** Legitimacy evidence / LEG
- **Type:** scoring
- **Priority / specificity:** 50 / 4
- **CF:** -0.4
- **Description:** Official sender whose only link points to an official domain.
- **Explanation shown to users:** A link to an official domain from an official sender is consistent with a genuine notice.

```
IF   sender.official AND ent.url_official >= 1 AND ent.url_suspicious == 0 AND NOT signal.credential_request
THEN CLASSIFY legitimate, CF -0.4
```
