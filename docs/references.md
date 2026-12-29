# Demo design references
Reviewed for the local demo on December 29, 2026.

- BLS describes front-desk coordination, room assignment and manager oversight of housekeeping. The demo separates task submission and review. https://www.bls.gov/ooh/management/lodging-managers.htm
- BLS describes front desk registration, record keeping and guest assistance. https://www.bls.gov/ocs/additional-resources/d317-hotel-clerks.htm
- The Tik Hotel Tehran listings include example starting prices from approximately 2.2 to 4.42 million toman for one night, while Tournegar lists a higher starting amount for Hotel Iran. Sarv room prices of 4.4, 7.2 and 11.5 million toman are fictional test rates. https://tikhotel.com/hotels/iran/tehran/price and https://tournegar.com/hotel/iran-hotel-tehran

## Iranian gateway design comparison

The local simulator stores integer toman because the room model already describes prices that way. It uses a request UUID, checks record ownership, computes the amount on the server and distinguishes pending, failed, paid, void and refunded results.

- PayPing's published plugin illustrates a return URL, merchant reference and separate verification request. Its currency handling shows why a rial amount requires explicit conversion for an interface expecting toman. This is historical plugin evidence. https://github.com/payping/plugins-ProVIP/blob/master/pro-vip-payping.php
- PayPing v3 documentation describes verifying the amount and merchant reference, and treating an already verified response differently from a new payment. https://skmtc.dev/payping/apis/payping/docs/v3/pay/verify/post
- The ZarinPal adapter documentation illustrates explicit IRR and IRT choices and repeated verification results. This is a third-party reference. Current official ZarinPal contract details remain unverified. https://pub.dev/documentation/pardakht/latest/pardakht/ZarinpalGateway-class.html

These references informed the test design. The simulator makes no network calls to providers and accepts no payment credentials.
