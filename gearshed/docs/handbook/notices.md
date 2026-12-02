# Notices

Customers hear from us in their shop's language through `notify` in
`src/notices.js`. A notice goes out when something the customer can see has
changed on a booking: it was held, confirmed, returned, cancelled, or its
dates, item or price changed. A charge the customer did not agree to at the
counter, such as a fee, gets its own notice with the amount.

One thing that happened is one notice. Nobody wants three messages because
three fields changed.

Training customers get no notices. `notify` takes care of that.

Texts are short. They name what happened and never why.
