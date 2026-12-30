# Google Play listing review

## December 30 review

The updated description explains who can invite partners and share customer
links. The five development captures still represent the right tasks.
Replace all five with signed-in Play captures after installation. For
Tracking, show an accepted load in progress, with the current stage and
next action visible. Keep access codes, customer names and links out of
the frame. Avoid the development overlay visible in the earlier captures.

The [English draft](listing-en-US.copy.json) covers both audiences. Real profiles require sign-in, vehicle signals depend on partner access, and customers need a private link and separate code. Team Tracking remains available after sign-in. The [previous code 20 copy](../android-20/listing-en-US.copy.json) is preserved for comparison. The [older manifest](../../listing-en-US.json) predates code 20.

Keep the existing [feature graphic](../../feature-graphic-1024x500.png) and app icon. The garage, driver, vehicles, route and available-space card still represent the product.

## Plan for the next phone captures

Use signed-in workspaces with managed synthetic data. Open the actual task, let the map and labels settle, and check the selected record and Back before accepting each frame. Keep any built-in account or vehicle badge. Avoid credentials, personal contact details, customer codes, private locations and developer overlays.

| Order | Task | Reason to replace the code 20 frame |
| --- | --- | --- |
| 1 | Discover a transporter and open its details | The old screen has retired audience labels and a prominent profile switch. |
| 2 | Find space in a connected dispatch network | The old preview has a large introduction and overlapping marker groups. |
| 3 | Open a fleet vehicle on the operator’s map | The old filter sheet misses fleet management. |
| 4 | Report space from a driver’s map | The old guest Tracking ID form is retired. |
| 5 | Follow an agreed shipment in team Tracking | The old transporter screen shows a list of actions that the map has replaced. |

Local development captures are layout evidence only. For publication, repeat on the exact Play-installed Android candidate. Keep original device frames, dimensions, hashes, package, version, installation source and commit together. Compare them against the [Google Play preview requirements](https://support.google.com/googleplay/android-developer/answer/9866151?hl=en). Check that the app content is unobstructed at phone size, select the approved images in order, and confirm the shared listing in both Internal and Closed testing. Preserve the existing testers and Closed testing countries.

## December 27 Android review

The local 1.4.5 (21) emulator run produced all five layouts at 1080 × 2400. Discovery and Dispatch used the same logistics account. For the fleet frame, choose a vehicle to show its assigned driver, capacity and controls. For Home, use an assigned driver with fresh capacity and an active shipment. Follow that card into Tracking for the fifth frame.

The development build places a tools badge over the account icon. Capture the final screens in the Play install without that badge. Use managed records with a realistic shipment reference, no customer names or contact details and a readable route. Keep the app's own example badges. Do not edit them out of a screenshot.
