// Fixed app copy only. Record names, descriptions and messages are never keys.
export const workflowRows: readonly (readonly string[])[] = [
  ["Back to Tracking", "ወደ ክትትል ተመለስ", "Gara hordoffiitti deebiʼi"],
  ["Back to shipment", "ወደ ጭነቱ ተመለስ", "Gara feʼumsaatti deebiʼi"],
  ["Check saved shipments", "የተቀመጡ ጭነቶችን ይመልከቱ", "Feʼumsa kuufame ilaalaa"],
  ["This shipment has no available sharing controls.", "ለዚህ ጭነት የማጋራት ቅንብሮች የሉም።", "Feʼumsa kanaaf qindaaʼinoonni qooddannaa hin jiran."],
  ["The request could not be confirmed. Try again.", "ጥያቄውን ማረጋገጥ አልተቻለም። እንደገና ይሞክሩ።", "Gaafficha mirkaneessuun hin dandaʼamne. Irra deebiʼaa yaalaa."],
  ["No reported vehicle locations.", "የተዘገበ የተሽከርካሪ ቦታ የለም።", "Bakki konkolaataa gabaafame hin jiru."],
  ["Vehicles without a reported location are available in List.", "ቦታቸው ያልተዘገበ ተሽከርካሪዎችን በዝርዝር ውስጥ ያገኛሉ።", "Konkolaattota bakki isaanii hin gabaafamne tarree keessatti argattu."],
  ["Manage vehicle", "ተሽከርካሪን ያስተዳድሩ", "Konkolaataa bulchaa"],
  ["Hide filters", "ማጣሪያዎቹን ደብቅ", "Calaltuu dhoksi"],
  ["No current route reported.", "የአሁኑ ጉዞ መስመር አልተዘገበም።", "Daandiin imala ammaa hin gabaafamne."],
  ["This account cannot create partner invitations.", "ይህ መለያ የአጋር ግብዣ መፍጠር አይችልም።", "Herregni kun affeerraa michootaa uumuu hin dandaʼu."],
  ["This vehicle uses an older sharing setting. In Capacity, choose Private Network before sharing with an account.", "ይህ መኪና የቀድሞ የማጋራት ቅንብር ይጠቀማል። ለመለያ ከማጋራትዎ በፊት በጭነት ቦታ ማስተዳደሪያ ውስጥ «የግል አጋሮች»ን ይምረጡ።", "Konkolaataan kun qindaaʼina qooddannaa durii fayyadama. Herrega waliin qooduu dura bakka Iddoo feʼumsaa keessatti «Michoota dhuunfaa» filadhaa."],
  ["Could not open Terms. Please try again.", "ውሎችን መክፈት አልተቻለም። እንደገና ይሞክሩ።", "Ulaagaalee banuun hin dandaʼamne. Irra deebiʼaa yaalaa."],
  ["Checking saved email access", "የተቀመጠ የኢሜይል መዳረሻ እየተፈተሸ ነው", "Seensi iimeelii kuufame ilaalamaa jira"],
  ["Loading transporter", "የአጓጓዥ መረጃ እየተጫነ ነው", "Odeeffannoon geejjibaa feʼamaa jira"],
  ["Loading Featured", "የዛሬ ትውውቅ እየተጫነ ነው", "Kan harʼaa feʼamaa jira"],
  ["Loading your shipments", "የጭነት መረጃዎ እየተጫነ ነው", "Odeeffannoon feʼumsa keessanii feʼamaa jira"],
  ["Loading shipment", "የጭነት መረጃ እየተጫነ ነው", "Odeeffannoon feʼumsaa feʼamaa jira"],
  ["Loading shipment updates", "የጭነት ወቅታዊ መረጃ እየተጫነ ነው", "Odeeffannoon haala feʼumsaa feʼamaa jira"],
  ["Loading shipments", "ጭነቶች እየተጫኑ ነው", "Feʼumsonni feʼamaa jiru"],
  ["Restoring your account", "መለያዎ እየተመለሰ ነው", "Herregni keessan deebifamaa jira"],
  ["Loading your dashboard", "የሥራ ማስተዳደሪያዎ እየተጫነ ነው", "Fuulli hojii keessanii feʼamaa jira"],
  ["Driver can update capacity", "ሹፌሩ ያለውን የጭነት ቦታ ማዘመን ይችላል", "Konkolaachisaan iddoo feʼumsaa haaromsuu dandaʼa"],
  ["Driver can update tracking", "ሹፌሩ የጭነት ክትትልን ማዘመን ይችላል", "Konkolaachisaan hordoffii feʼumsaa haaromsuu dandaʼa"],
  ["Save change", "ለውጡን አስቀምጥ", "Jijjiirama kuusi"],
  ["Allow public display of my driver photo", "የአሽከርካሪ ፎቶዬ ለሁሉም እንዲታይ እፈቅዳለሁ", "Suuraan koo kan konkolaachisaa uummataaf akka mulʼatu nan hayyama"],
  ["The driver silhouette will appear instead.", "በፎቶው ፋንታ የአሽከርካሪ ምልክት ይታያል።", "Bakka suuraa mallattoon konkolaachisaa ni mulʼata."],
  ["Your public driver photo", "ለሁሉም የሚታየው የአሽከርካሪ ፎቶዎ", "Suuraa keessan kan konkolaachisaa uummataaf mulʼatu"],
  ["Your transporter profile image", "የትራንስፖርት አቅራቢ መገለጫዎ ምስል", "Suuraa fuula keessan kan dhiyeessaa geejjibaa"],
  ["Remove capacity access?", "የጭነት ቦታዎን የማየት ፈቃድ ያስወግዱ?", "Hayyama iddoo feʼumsaa ilaaluu haquu?"],
  ["Keep access", "ፈቃዱን አቆይ", "Hayyamni haa turu"],
  ["Remove access", "ፈቃዱን አስወግድ", "Hayyama haqi"],
  ["Remove tracking access?", "ክትትሉን የማየት ፈቃድ ያስወግዱ?", "Hayyama hordoffii ilaaluu haquu?"],
  ["This person will no longer be able to view this shipment.", "ይህ ሰው የዚህን ጭነት ክትትል ከእንግዲህ ማየት አይችልም።", "Namni kun hordoffii feʼumsa kanaa kana booda ilaaluu hin dandaʼu."],
  ["Cancel this tracking?", "ይህን ክትትል ይሰርዙ?", "Hordoffii kana haquu?"],
  ["Customer access will end. Your shipment history will remain.", "ደንበኛው ክትትሉን ማየት ያቆማል። የጭነቱ ታሪክ ግን ይቀመጣል።", "Maamilaan hordoffii ilaaluu hin dandaʼu. Seenaan feʼumsa keessanii ni tura."],
  ["Keep tracking", "ክትትሉን ቀጥል", "Hordoffiin haa itti fufu"],
  ["Cancel tracking", "ክትትሉን ሰርዝ", "Hordoffii haqi"],
  ["Remove access for {email}", "የ{email} ፈቃድ አስወግድ", "Hayyama {email} haqi"],
  [
    "Usual routes",
    "የተለመዱ መስመሮች",
    "Karaawwan yeroo baayʼee tajaajiltan"],
  [
    "Usual routes or area",
    "ብዙ ጊዜ የሚያገለግሉባቸው መስመሮች ወይም አካባቢ",
    "Karaawwan ykn naannoo yeroo baayʼee tajaajiltan"],
  [
    "Shipment preferences",
    "የጭነት ምርጫዎች",
    "Filannoo feʼumsaa"],
  [
    "Set your available space and where you can take a shipment.",
    "አሁን ያለውን የጭነት ቦታና ጭነት የሚወስዱበትን መስመር ይግለጹ።",
    "Iddoo feʼumsaa amma jiru fi gara eessaatti feʼumsa geessuu dandeessan ibsaa."],
  [
    "Where can you take a shipment?",
    "ጭነት ወደየት መውሰድ ይችላሉ?",
    "Feʼumsa gara eessaatti geessuu dandeessu?"],
  [
    "Loading truck capacity",
    "የመኪናው የጭነት ቦታ እየተጫነ ነው",
    "Iddoon feʼumsaa konkolaataa feʼamaa jira"],
  [
    "Update capacity",
    "የጭነት ቦታ ያዘምኑ",
    "Iddoo feʼumsaa haaromsi"],
  [
    "Update duty status",
    "የሥራ ሁኔታዎን ያዘምኑ",
    "Haala hojii haaromsi"],
  [
    "A review applies to the named document, not a service guarantee.",
    "ግምገማው ለተጠቀሰው ሰነድ ብቻ ነው፤ የአገልግሎት ዋስትና አይደለም።",
    "Sakattaʼinsi kun sanada ibsame qofaaf; wabii tajaajilaa miti."],
  [
    "A rotating showcase, not a ranking. Programme times are not truck availability.",
    "መኪናዎች በተራ ይቀርባሉ፤ የደረጃ ውድድር አይደለም። የፕሮግራሙ ሰዓት መኪናው ነፃ የሚሆንበትን ጊዜ አያመለክትም።",
    "Konkolaattotni dabareedhaan dhiyaatu; dorgommii sadarkaa miti. Yeroon sagantaa yeroo konkolaataan bilisa taʼu hin agarsiisu."],
  [
    "About your business",
    "ስለ ንግድዎ",
    "Waaʼee hojii keessanii"],
  [
    "Access will end. Shipment, audit and document history will be retained.",
    "መዳረሻዎ ይዘጋል። የጭነት፣ የኦዲትና የሰነድ ታሪክ ይቀመጣል።",
    "Seensi keessan ni cufama. Seenaa feʼumsaa, odiitii fi sanadaa ni eegna."],
  [
    "Account details saved.",
    "የመለያ መረጃዎ ተቀምጧል።",
    "Odeeffannoon herrega keessanii kuufameera."],
  [
    "Account verification code",
    "የመለያ ማረጋገጫ ኮድ",
    "Koodii mirkaneessa herregaa"],
  [
    "Add email access",
    "በኢሜይል መዳረሻ ጨምር",
    "Seensa iimeeliin kenni"],
  [
    "Add recipient",
    "ተቀባይ ጨምር",
    "Fudhataa dabali"],
  [
    "Add the amount you paid and its transfer reference. Never upload passwords, PINs or sign-in codes.",
    "የከፈሉትን መጠንና የማስተላለፊያ ቁጥር ያስገቡ። የይለፍ ቃል፣ PIN ወይም የመግቢያ ኮድ ፈጽሞ አይጫኑ።",
    "Maallaqa kaffaltanii fi lakkoofsa dabarsa isaa galchaa. Jecha iccitii, PIN ykn koodii seensaa hin feʼinaa."],
  [
    "Add your truck, or ask your fleet owner to assign one, before sharing capacity.",
    "የጭነት ቦታ ከማጋራትዎ በፊት መኪናዎን ይጨምሩ፣ ወይም ባለቤቱ መኪና እንዲመድብልዎ ይጠይቁ።",
    "Iddoo feʼumsaa qooduu dura konkolaataa keessan dabalaa ykn abbaa konkolaattota keessanii akka isiniif ramadu gaafadhaa."],
  [
    "Approximate location saved.",
    "ግምታዊ አካባቢዎ ተቀምጧል።",
    "Bakkeeffamni tilmaamaa kuufameera."],
  [
    "Ask the assigned driver to share the truck’s location before publishing.",
    "ከማተምዎ በፊት የተመደበው ሹፌር የመኪናውን አካባቢ እንዲያጋራ ይጠይቁ።",
    "Maxxansuu dura konkolaachisaa ramadame bakkeeffama konkolaataa akka qoodu gaafadhaa."],
  [
    "Availability coverage",
    "የሚሠሩበት አካባቢ",
    "Naannoo tajaajilaa"],
  [
    "Available space",
    "ክፍት የጭነት ቦታ",
    "Iddoo feʼumsaa banaa"],
  [
    "Cancel changes",
    "ለውጦችን ተው",
    "Jijjiirama dhiisi"],
  [
    "Cancel submission",
    "ማስገባት ተው",
    "Galchuu dhiisi"],
  [
    "Cancel this action",
    "ይህን እርምጃ ተው",
    "Tarkaanfii kana dhiisi"],
  [
    "Cancellation ends customer access and keeps your shipment history. It cannot be undone here.",
    "ሲሰርዙ የደንበኛው መዳረሻ ይዘጋል፣ የጭነት ታሪኩ ግን ይቀመጣል። ከዚህ ይህን ለውጥ መመለስ አይቻልም።",
    "Haqamuun seensa maamilaa cufa; seenaa feʼumsaa garuu eega. Asitti deebisuun hin dandaʼamu."],
  [
    "Choose a region",
    "ክልል ይምረጡ",
    "Naannoo filadhaa"],
  [
    "Choose compatible trailers. The attached trailer always stays selected.",
    "የሚገጥሙ ተሳቢዎችን ይምረጡ። አሁን የተገጠመው ተሳቢ በምርጫው ውስጥ ይቆያል።",
    "Tireelaroota walsiman filadhaa. Kan amma hidhame filatamee tura."],
  [
    "Choose how you operate. You can add trucks and documents next.",
    "እንዴት እንደሚሠሩ ይምረጡ። ከዚያ መኪናዎችንና ሰነዶችን መጨመር ይችላሉ።",
    "Akkaataa hojii keessanii filadhaa. Itti aansuun konkolaattotaa fi sanadoota dabaluun ni dandaʼama."],
  [
    "Choose the next step, then save it.",
    "ቀጣዩን ደረጃ ይምረጡ፣ ከዚያ ያስቀምጡ።",
    "Tarkaanfii itti aanu filadhaa, achiis kuusaa."],
  [
    "Confirm current documents, capacity, cargo fit, price and timing directly.",
    "ወቅታዊ ሰነዶችን፣ የጭነት ቦታን፣ መስማማቱን፣ ዋጋና ጊዜን በቀጥታ ያረጋግጡ።",
    "Sanada yeroo ammaa, iddoo feʼumsaa, mijachuu feʼumsaa, gatii fi yeroo kallattiin mirkaneeffadhaa."],
  [
    "Confirm it is you",
    "እርስዎ መሆንዎን ያረጋግጡ",
    "Eenyummaa keessan mirkaneessaa"],
  [
    "Confirm your new email",
    "አዲሱን ኢሜይል ያረጋግጡ",
    "Iimeelii haaraa mirkaneessaa"],
  [
    "Correct, reassign or cancel shipment",
    "የጭነት መረጃን አስተካክል፣ መኪና ቀይር ወይም ሰርዝ",
    "Feʼumsa sirreessi, konkolaataa jijjiiri ykn haqi"],
  [
    "Create account",
    "መለያ ፍጠር",
    "Herrega bani"],
  [
    "Create shipment",
    "ጭነት ፍጠር",
    "Feʼumsa galmeessi"],
  [
    "Customers sign in with a code sent to their email.",
    "ደንበኞች ወደ ኢሜይላቸው በሚላክ ኮድ ይገባሉ።",
    "Maamiltoonni koodii iimeeliin ergamuun seenu."],
  [
    "Delivery date (optional, YYYY-MM-DD)",
    "የማድረሻ ቀን (ከፈለጉ፣ YYYY-MM-DD)",
    "Guyyaa geessuu (yoo barbaaddan, YYYY-MM-DD)"],
  [
    "Delivery is not confirmed yet. Retry this message safely.",
    "መልዕክቱ መድረሱ ገና አልተረጋገጠም። በደህና እንደገና ሊሞክሩ ይችላሉ።",
    "Ergaan gaʼuun isaa hin mirkanoofne. Sodaa malee irra deebiʼanii yaaluun ni dandaʼama."],
  [
    "Document name (optional)",
    "የሰነድ ስም (ከፈለጉ)",
    "Maqaa sanadaa (yoo barbaaddan)"],
  [
    "Document type",
    "የሰነድ ዓይነት",
    "Gosa sanadaa"],
  [
    "Driver contact and access",
    "የሹፌር አድራሻና ፈቃዶች",
    "Quunnamtii fi hayyama konkolaachisaa"],
  [
    "Driver email",
    "የሹፌር ኢሜይል",
    "Iimeelii konkolaachisaa"],
  [
    "Driver phone",
    "የሹፌር ስልክ",
    "Bilbila konkolaachisaa"],
  [
    "Edit regular service",
    "መደበኛ አገልግሎት አስተካክል",
    "Tajaajila idilee sirreessi"],
  [
    "Email verification code",
    "የኢሜይል ማረጋገጫ ኮድ",
    "Koodii mirkaneessa iimeelii"],
  [
    "End messaging? Our team will keep your request and may still call you.",
    "መጻጻፍ ይጨርሱ? ቡድናችን ጥያቄዎን ያስቀምጣል፣ በስልክም ሊያነጋግርዎ ይችላል።",
    "Ergaa wal jijjiiruu xumurtuu? Gareen keenya gaaffii keessan eega; bilbilaan isin quunnamuu dandaʼa."],
  [
    "Go Off Duty",
    "ከሥራ ውጭ አድርግ",
    "Hojii irraa boqodhu"],
  [
    "Help people recognize the driver behind the truck. Your photo may appear in public capacity and Featured.",
    "ሰዎች የመኪናውን ሹፌር እንዲያውቁ ያግዟቸው። ፎቶዎ በክፍት ጭነት ቦታና በተመረጡ መኪናዎች ገጽ ሊታይ ይችላል።",
    "Namoonni konkolaachisaa konkolaataa kanaa akka beekan gargaaraa. Suuraan keessan gabaa ifaa fi sagantaa konkolaattota filatamanii irratti mulʼachuu dandaʼa."],
  [
    "Include approximate location",
    "ግምታዊ አካባቢ ጨምር",
    "Bakkeeffama tilmaamaa dabali"],
  [
    "Introduce your transport business. A published profile lets customers find your eligible trucks in public and privately shared capacity.",
    "የትራንስፖርት ሥራዎን ያስተዋውቁ። መገለጫዎ ሲታተም ደንበኞች የሚያጋሯቸውን መኪናዎች በክፍት ገጽና በግል መዳረሻ ማግኘት ይችላሉ።",
    "Hojii geejjibaa keessan beeksisaa. Fuulli keessan yoo maxxanfame, maamiltoonni konkolaattota qooddan gabaa ifaa fi seensa dhuunfaa irratti argatu."],
  [
    "Keep customers informed after you agree the transport work.",
    "መጓጓዙን ከተስማሙ በኋላ ደንበኞችን ወቅታዊ መረጃ ያሳውቁ።",
    "Hojii geejjibaa irratti erga walii galtanii booda maamiltootaaf odeeffannoo yeroo ammaa kennaa."],
  [
    "Keep your availability, coverage and approximate location up to date.",
    "የጭነት ቦታዎን፣ የሚሠሩበትን አካባቢና ግምታዊ መገኛዎን ያዘምኑ።",
    "Iddoo feʼumsaa, naannoo tajaajilaa fi bakkeeffama tilmaamaa keessan haaromsaa."],
  [
    "Location privacy",
    "የመገኛ ግላዊነት",
    "Iccitii bakkeeffamaa"],
  [
    "Make your trucks discoverable",
    "መኪናዎችዎ እንዲገኙ ያድርጉ",
    "Konkolaattotni keessan akka argaman godhaa"],
  [
    "Manage your trucks, share availability and keep customers informed.",
    "መኪናዎችዎን ያስተዳድሩ፣ ያለውን የጭነት ቦታ ያሳውቁ፣ ደንበኞችንም በመረጃ ያግዙ።",
    "Konkolaattota bulchaa, iddoo feʼumsaa beeksisaa, maamiltootaaf odeeffannoo kennaa."],
  [
    "Mark Available",
    "ለሥራ ዝግጁ አድርግ",
    "Hojii fudhachuuf qophaaʼaa godhi"],
  [
    "Matches reported truck locations, allowing for their location accuracy.",
    "መኪናው ካሳወቀው ግምታዊ አካባቢ አንፃር ይዛመዳል።",
    "Bakkeeffama konkolaataa gabaafame waliin walsimsiisa; sirrii taʼuun bakkeeffamaa tilmaama keessa gala."],
  [
    "Message to transport team",
    "ለትራንስፖርት ቡድኑ መልዕክት",
    "Ergaa garee geejjibaaf"],
  [
    "More drivers",
    "ተጨማሪ ሹፌሮች",
    "Konkolaachistoota dabalataa"],
  [
    "More retired trucks",
    "ተጨማሪ ከሥራ የወጡ መኪናዎች",
    "Konkolaattota hojii irraa baʼan dabalataa"],
  [
    "More shipments",
    "ተጨማሪ ጭነቶች",
    "Feʼumsa dabalataa"],
  [
    "New shipment",
    "አዲስ ጭነት",
    "Feʼumsa haaraa"],
  [
    "Next profiles",
    "ቀጣይ መገለጫዎች",
    "Fuula itti aanu"],
  [
    "Next trucks",
    "ቀጣይ መኪናዎች",
    "Konkolaattota itti aanan"],
  [
    "No assigned truck is available. Add a truck and assign its driver first.",
    "ሹፌር የተመደበበት መኪና የለም። መጀመሪያ መኪና ጨምረው ሹፌር ይመድቡ።",
    "Konkolaataan konkolaachisaan ramadameef hin jiru. Dura konkolaataa dabalaa, konkolaachisaa ramadaa."],
  [
    "No document profiles are available for this account yet.",
    "ለዚህ መለያ ሰነድ የሚቀርብለት አካል ገና የለም።",
    "Herrega kanaaf qaamni sanada dhiyeeffatu hin jiru."],
  [
    "No email access added for this truck.",
    "ለዚህ መኪና የኢሜይል መዳረሻ አልተጨመረም።",
    "Konkolaataa kanaaf seensi iimeelii hin kennamne."],
  [
    "No other eligible truck is available. Assign a driver to a replacement truck in your fleet first.",
    "ሌላ ተስማሚ መኪና የለም። መጀመሪያ ለምትኩ መኪና ሹፌር ይመድቡ።",
    "Konkolaataan bakka buʼu hin jiru. Dura konkolaataa bakka buʼuuf konkolaachisaa ramadaa."],
  [
    "No pending invitation. Ask your fleet owner to invite this email.",
    "የሚጠብቅ ግብዣ የለም። ባለቤቱ ለዚህ ኢሜይል ግብዣ እንዲልክ ይጠይቁ።",
    "Affeerraan eegamu hin jiru. Abbaan konkolaattotaa iimeelii kana akka affeeru gaafadhaa."],
  [
    "No profiles with matching available trucks. Try another search or change the truck filters.",
    "ከፍለጋዎ ጋር የሚዛመድ ባለቦታ መኪና ያለው አጓጓዥ አልተገኘም። ሌላ ፍለጋ ይሞክሩ ወይም የመኪና ማጣሪያዎችን ይቀይሩ።",
    "Geejjibaan konkolaataa iddoo feʼumsaa qabuun walsimu hin argamne. Barbaacha ykn calaltuu konkolaataa jijjiiraa."],
  [
    "No programme scheduled.",
    "የታቀደ ፕሮግራም የለም።",
    "Sagantaan hin qophoofne."],
  [
    "No shipments yet.",
    "ጭነት ገና የለም።",
    "Feʼumsi ammatti hin jiru."],
  [
    "No transporter account needed. Access stays open while you use it and closes after 30 minutes of inactivity.",
    "የአጓጓዥ መለያ አያስፈልግም። እየተጠቀሙ መዳረሻው ክፍት ይቆያል፤ ለ30 ደቂቃ ሳይጠቀሙ ሲቀሩ ይዘጋል።",
    "Herregni geejjibaa hin barbaachisu. Yeroo fayyadamtan seensi banaa tura; daqiiqaa 30 yoo hin fayyadamne ni cufama."],
  [
    "No truck",
    "መኪና የለም",
    "Konkolaataan hin jiru"],
  [
    "No trucks are available to manage here. Add your truck or ask your fleet owner to enable capacity management.",
    "እዚህ ሊያስተዳድሩት የሚችሉት መኪና የለም። መኪናዎን ይጨምሩ ወይም ባለቤቱ የጭነት ቦታ ማስተዳደር እንዲፈቅድልዎ ይጠይቁ።",
    "Asitti konkolaataan bulchuu dandeessan hin jiru. Konkolaataa keessan dabalaa ykn abbaa konkolaattotaa hayyama iddoo feʼumsaa bulchuu gaafadhaa."],
  [
    "No trucks listed.",
    "የተዘረዘሩ መኪናዎች የሉም።",
    "Konkolaataan tarreeffame hin jiru."],
  [
    "Only a driver can manage their own public photo.",
    "የራሱን ይፋዊ ፎቶ ማስተዳደር የሚችለው ሹፌሩ ብቻ ነው።",
    "Suuraa isaa ifatti mulʼatu bulchuu kan dandaʼu konkolaachisaa qofa."],
  [
    "Only the currently attached trailer is shown in capacity searches.",
    "በጭነት ቦታ ፍለጋ የሚታየው አሁን የተገጠመው ተሳቢ ብቻ ነው።",
    "Barbaacha iddoo feʼumsaa keessatti tireelara amma hidhame qofatu mulʼata."],
  [
    "Open Loadgistic",
    "Loadgistic ክፈት",
    "Loadgistic bani"],
  [
    "Open Loadgistic to find capacity or access your account. Your saved sessions have not changed.",
    "የጭነት ቦታ ለመፈለግ ወይም ወደ መለያዎ ለመግባት Loadgistic ይክፈቱ። የተቀመጡ መግቢያዎችዎ አልተቀየሩም።",
    "Iddoo feʼumsaa barbaaduuf ykn herrega keessan seenuuf Loadgistic banaa. Seensi kuufame hin jijjiiramne."],
  [
    "Open shipment",
    "ጭነቱን ክፈት",
    "Feʼumsa bani"],
  [
    "Open the confirmation links from your inboxes. Return here to check when the change is complete.",
    "ወደ ሁለቱም ኢሜይሎች የተላኩትን ማረጋገጫ ሊንኮች ይክፈቱ። ለውጡ መጠናቀቁን ለማየት ወደዚህ ይመለሱ።",
    "Iimeelii lamaan irraa hidhaa mirkaneessaa banaa. Jijjiiramni xumuramuu isaa ilaaluuf asitti deebiʼaa."],
  [
    "Other recipients (optional)",
    "ሌሎች ተቀባዮች (ከፈለጉ)",
    "Fudhattoota biroo (yoo barbaaddan)"],
  [
    "Permission valid until (YYYY-MM-DD)",
    "ፈቃዱ የሚያበቃበት ቀን (YYYY-MM-DD)",
    "Hayyamni hanga (YYYY-MM-DD)"],
  [
    "Photo proof (optional)",
    "የፎቶ ማስረጃ (ከፈለጉ)",
    "Ragaa suuraa (yoo barbaaddan)"],
  [
    "Pickup date (optional, YYYY-MM-DD)",
    "የመጫኛ ቀን (ከፈለጉ፣ YYYY-MM-DD)",
    "Guyyaa feʼuu (yoo barbaaddan, YYYY-MM-DD)"],
  [
    "Plate",
    "የሰሌዳ ቁጥር",
    "Lakkoofsa gabatee"],
  [
    "Previous drivers",
    "ቀዳሚ ሹፌሮች",
    "Konkolaachistoota duraanii"],
  [
    "Previous retired trucks",
    "ቀዳሚ ከሥራ የወጡ መኪናዎች",
    "Konkolaattota hojii irraa baʼan duraanii"],
  [
    "Previous shipments",
    "ቀዳሚ ጭነቶች",
    "Feʼumsa duraanii"],
  [
    "Previous trucks",
    "ቀዳሚ መኪናዎች",
    "Konkolaattota duraanii"],
  [
    "Private access is paused while the app is in the background.",
    "አፑ በጀርባ ሲሆን የግል መዳረሻ ይቆማል።",
    "Yeroo appiin duubatti jiru seensi dhuunfaa ni dhaabbata."],
  [
    "Profile image",
    "የመገለጫ ምስል",
    "Suuraa fuulaa"],
  [
    "Public contact details",
    "ይፋዊ የመገናኛ መረጃ",
    "Odeeffannoo quunnamtii ifaa"],
  [
    "Publish review",
    "ግምገማ አትም",
    "Yaada maxxansi"],
  [
    "Publish transporter profile",
    "የአጓጓዥ መገለጫ አትም",
    "Fuula geejjibaa maxxansi"],
  [
    "Reason for this change",
    "የዚህ ለውጥ ምክንያት",
    "Sababa jijjiirama kanaa"],
  [
    "Reason for truck change",
    "መኪና የመቀየሪያ ምክንያት",
    "Sababa konkolaataa jijjiiruu"],
  [
    "Receipt (optional)",
    "ደረሰኝ (ከፈለጉ)",
    "Nagahee (yoo barbaaddan)"],
  [
    "Recipient email",
    "የተቀባይ ኢሜይል",
    "Iimeelii fudhataa"],
  [
    "Refresh account security",
    "የመለያ ደህንነት አድስ",
    "Nageenya herregaa haaromsi"],
  [
    "Refresh conversation",
    "ውይይት አድስ",
    "Haasawa haaromsi"],
  [
    "Refresh documents",
    "ሰነዶች አድስ",
    "Sanadoota haaromsi"],
  [
    "Refresh photo",
    "ፎቶ አድስ",
    "Suuraa haaromsi"],
  [
    "Refresh regular service",
    "መደበኛ አገልግሎት አድስ",
    "Tajaajila idilee haaromsi"],
  [
    "Refresh sharing",
    "የማጋሪያ መረጃ አድስ",
    "Odeeffannoo qooduu haaromsi"],
  [
    "Refresh shipment",
    "የጭነት መረጃ አድስ",
    "Odeeffannoo feʼumsaa haaromsi"],
  [
    "Refresh shipments",
    "ጭነቶች አድስ",
    "Feʼumsa haaromsi"],
  [
    "Refresh updates",
    "ወቅታዊ መረጃ አድስ",
    "Odeeffannoo haaraa ilaali"],
  [
    "Routes and areas",
    "መስመሮችና የአገልግሎት አካባቢዎች",
    "Karaawwan fi naannolee tajaajilaa"],
  [
    "Reload current details",
    "ወቅታዊ መረጃ እንደገና ጫን",
    "Odeeffannoo amma jiru irra deebiʼii feʼi"],
  [
    "Reload current details above before making another change.",
    "ሌላ ለውጥ ከማድረግዎ በፊት ከላይ ያለውን ወቅታዊ መረጃ እንደገና ይጫኑ።",
    "Jijjiirama biraa gochuu dura odeeffannoo amma jiru armaan olii irra deebiʼaa feʼaa."],
  [
    "Remove driver from fleet",
    "ሹፌሩን ከመኪናዎች ቡድኑ አስወግድ",
    "Konkolaachisaa garee konkolaattotaa keessaa baasi"],
  [
    "Remove my area",
    "የእኔን አካባቢ ምርጫ አስወግድ",
    "Filannoo naannoo koo haqi"],
  [
    "Remove profile image",
    "የመገለጫ ምስል አስወግድ",
    "Suuraa fuulaa haqi"],
  [
    "Remove public photo",
    "ይፋዊ ፎቶ አስወግድ",
    "Suuraa ifaa haqi"],
  [
    "Remove truck city",
    "የተመረጠችውን የመኪና ከተማ አስወግድ",
    "Magaalaa konkolaataa filatame haqi"],
  [
    "Reset truck filters",
    "የመኪና ማጣሪያዎች አጽዳ",
    "Calaltuu konkolaataa haqi"],
  [
    "Resolve these items first:",
    "መጀመሪያ እነዚህን ይፍቱ፦",
    "Dura kana furmaata itti kennaa:"],
  [
    "Retry clearing chat access",
    "የውይይት መዳረሻን ማጽዳት እንደገና ሞክር",
    "Seensa haasawaa haquu irra deebiʼii yaali"],
  [
    "Retry clearing saved access",
    "የተቀመጠ መዳረሻን ማጽዳት እንደገና ሞክር",
    "Seensa kuufame haquu irra deebiʼii yaali"],
  [
    "Retry results",
    "ውጤቶችን እንደገና ጫን",
    "Buʼaawwan irra deebiʼii feʼi"],
  [
    "Retry sign-out",
    "መውጣት እንደገና ሞክር",
    "Baʼuu irra deebiʼii yaali"],
  [
    "Review comment (optional)",
    "የግምገማ አስተያየት (ከፈለጉ)",
    "Yaada sakattaʼinsaa (yoo barbaaddan)"],
  [
    "Review your transporter",
    "አጓጓዥዎን ይገምግሙ",
    "Geejjibaa keessan madaalaa"],
  [
    "Reviewed documents: matches every document you select. Review applies to that document, not a service guarantee.",
    "የተገመገሙ ሰነዶች፦ የመረጧቸው ሁሉ ይዛመዳሉ። ግምገማው ለሰነዱ ብቻ ነው፤ የአገልግሎት ዋስትና አይደለም።",
    "Sanadoota sakattaʼaman: kan filattan hundi jiraachuu qaba. Sakattaʼinsi sanada qofaaf; wabii tajaajilaa miti."],
  [
    "Save assignment and access",
    "የመኪና ምደባና ፈቃዶች አስቀምጥ",
    "Ramaddii fi hayyama kuusi"],
  [
    "Save capacity",
    "የጭነት ቦታ አስቀምጥ",
    "Iddoo feʼumsaa kuusi"],
  [
    "Save driver contact",
    "የሹፌር አድራሻ አስቀምጥ",
    "Quunnamtii konkolaachisaa kuusi"],
  [
    "Save profile image",
    "የመገለጫ ምስል አስቀምጥ",
    "Suuraa fuulaa kuusi"],
  [
    "Save public photo",
    "ይፋዊ ፎቶ አስቀምጥ",
    "Suuraa ifaa kuusi"],
  [
    "No signal on the map yet",
    "ገና በካርታው ላይ ምልክት የለም",
    "Ammaaf kaartaa irratti mallattoon hin jiru"],
  [
    "Add a location or publish capacity to see it here.",
    "አካባቢ ያስገቡ ወይም ያለውን የጭነት ቦታ ያሳውቁ።",
    "Bakka galchi yookaan iddoo feʼumsaa maxxansi."],
  [
    "Sharing settings",
    "የማጋራት ቅንብር",
    "Qindaaʼina qoodinsaa"],
  [
    "Update sharing settings",
    "ማን እንደሚያየው ይቀይሩ",
    "Eenyutu akka argu jijjiiri"],
  [
    "Set vehicle location",
    "የተሽከርካሪውን አካባቢ ያስተካክሉ",
    "Bakka konkolaataa qindeessi"],
  [
    "Close capacity editor",
    "የጭነት ቦታ ማስተካከያውን ዝጋ",
    "Gulaalaa iddoo feʼumsaa cufi"],
  [
    "Save sharing settings",
    "የማጋራት ቅንብሩን አስቀምጥ",
    "Qindaaʼina qoodinsaa kuusi"],
  [
    "Approximate location updates every 10 minutes while Capacity is open.",
    "የጭነት ቦታ ገጽ ክፍት ሲሆን ግምታዊ አካባቢው በየ10 ደቂቃው ይዘምናል።",
    "Iddoo feʼumsaa yeroo banamu, bakki tilmaamame daqiiqaa 10tti haaroma."],
  [
    "Routes",
    "መስመሮች",
    "Karaawwan"],
  [
    "Manage corridor routes and service areas",
    "የመጓጓዣ መስመሮችንና የአገልግሎት አካባቢዎችን አስተዳድር",
    "Karaawwan geejjibaa fi naannolee tajaajilaa bulchi"],
  ["Edit route", "መስመሩን አስተካክል", "Karaa gulaali"],
  ["Edit area", "አካባቢውን አስተካክል", "Naannoo gulaali"],
  ["Remove area", "አካባቢውን አስወግድ", "Naannoo haqi"],
  ["Remove route?", "መስመሩን ያስወግዱ?", "Karaa kana haqxuu?"],
  ["Remove area?", "አካባቢውን ያስወግዱ?", "Naannoo kana haqxuu?"],
  ["Save route", "መስመሩን አስቀምጥ", "Karaa kuusi"],
  ["Save area", "አካባቢውን አስቀምጥ", "Naannoo kuusi"],
  [
    "Save regular service",
    "መደበኛ አገልግሎት አስቀምጥ",
    "Tajaajila idilee kuusi"],
  [
    "Save transporter profile",
    "የአጓጓዥ መገለጫ አስቀምጥ",
    "Fuula geejjibaa kuusi"],
  [
    "Search cities",
    "ከተሞችን ፈልግ",
    "Magaalota barbaadi"],
  [
    "Send deactivation code",
    "የመለያ መዝጊያ ኮድ ላክ",
    "Koodii herrega cufuu ergi"],
  [
    "Send for review",
    "ለግምገማ ላክ",
    "Sakattaʼinsaaf ergi"],
  [
    "Send invitation email",
    "የግብዣ ኢሜይል ላክ",
    "Iimeelii affeerraa ergi"],
  [
    "Separate additional emails with commas. Each person receives their own access by email.",
    "ተጨማሪ ኢሜይሎችን በኮማ ይለዩ። እያንዳንዱ ሰው የራሱን መዳረሻ በኢሜይል ይቀበላል።",
    "Iimeelota dabalataa koomaan adda baasaa. Tokkoon tokkoon namaa seensa isaa iimeeliin argata."],
  [
    "Set up transporter profile",
    "የአጓጓዥ መገለጫ ያዘጋጁ",
    "Fuula geejjibaa qopheessaa"],
  [
    "Set up your transporter account",
    "የአጓጓዥ መለያዎን ያዘጋጁ",
    "Herrega geejjibaa keessan qopheessaa"],
  [
    "Share capacity with this email",
    "የጭነት ቦታን ለዚህ ኢሜይል አጋራ",
    "Iddoo feʼumsaa iimeelii kanaaf qoodi"],
  [
    "Share current location",
    "ወቅታዊ መገኛ አጋራ",
    "Bakkeeffama amma jiru qoodi"],
  [
    "Share privately with the brokers and customers you work with. Each email gets access only to the trucks you choose.",
    "አብረዋቸው ለሚሠሩ ደላሎችና ደንበኞች በግል ያጋሩ። እያንዳንዱ ኢሜይል የመረጡለትን መኪናዎች ብቻ ያያል።",
    "Daldaltoota giddu galeessaa fi maamiltoota waliin hojjettaniif dhuunfaatti qoodaa. Iimeeliin tokko konkolaattota isaaf filattan qofa argata."],
  [
    "Share with Loadgistic so our brokerage team can consider this truck for transport requests.",
    "የደላላ ቡድናችን ለትራንስፖርት ጥያቄዎች ይህን መኪና እንዲያይ ለLoadgistic ያጋሩ።",
    "Gareen giddu galeessaa keenya gaaffii geejjibaaf konkolaataa kana akka ilaalu Loadgistic waliin qoodaa."],
  [
    "Show the route or area your transport business usually serves. Set each truck’s current availability separately.",
    "ዘወትር የሚሠሩበትን መስመር ወይም አካባቢ ያሳዩ። የእያንዳንዱን መኪና ወቅታዊ የጭነት ቦታ ለብቻው ያዘጋጁ።",
    "Karaa ykn naannoo yeroo baayʼee tajaajiltan agarsiisaa. Iddoo feʼumsaa yeroo ammaa konkolaataa tokkoon tokkoof addatti kaaʼaa."],
  [
    "Show to customers",
    "ለደንበኞች አሳይ",
    "Maamiltootatti agarsiisi"],
  [
    "Sign-in code",
    "የመግቢያ ኮድ",
    "Koodii seensaa"],
  [
    "Some emails are still awaiting delivery. You do not need to add those recipients again.",
    "አንዳንድ ኢሜይሎች ገና እየተላኩ ነው። እነዚያን ተቀባዮች እንደገና መጨመር አያስፈልግም።",
    "Iimeelonni tokko tokko ammatti ergamaa jiru. Fudhattoota sana irra deebiʼanii dabaluun hin barbaachisu."],
  [
    "Start a new request",
    "አዲስ ጥያቄ ጀምር",
    "Gaaffii haaraa jalqabi"],
  [
    "Start tracking",
    "ክትትል ጀምር",
    "Hordoffii jalqabi"],
  [
    "Submit a document",
    "ሰነድ አስገባ",
    "Sanada dhiyeessi"],
  [
    "Submit documents for review. Each review belongs to the workspace, driver or vehicle shown below.",
    "ሰነዶችን ለግምገማ ያቅርቡ። እያንዳንዱ ግምገማ ከታች ከሚታየው የሥራ ቦታ፣ ሹፌር ወይም ተሽከርካሪ ጋር ይያያዛል።",
    "Sanadoota sakattaʼinsaaf dhiyeessaa. Sakattaʼinsi tokkoon tokkoo iddoo hojii, konkolaachisaa ykn konkolaataa armaan gadii ilaallata."],
  [
    "This workspace will stop receiving shared Capacity and Tracking. Its team will lose workspace access. Existing history is retained.",
    "ይህ የሥራ ቦታ የተሽከርካሪ አቅምና የጭነት ክትትል ማግኘቱን ያቆማል። የቡድኑ አባላት መዳረሻ ያጣሉ። ያለው ታሪክ ግን ይቀራል።",
    "Iddoon hojii kun dandeettii geejjibaa fi hordoffii qoodamu argachuu ni dhaaba. Miseensonni garee isaa seensa ni dhabu. Seenaan duraan jiru garuu ni tura."],
  [
    "Tell us where your shipment is going. We’ll help you find a transporter and discuss the details.",
    "ጭነትዎ ወዴት እንደሚሄድ ይንገሩን። አጓጓዥ ለማግኘትና ዝርዝሮቹን ለመወያየት እናግዝዎታለን።",
    "Feʼumsi keessan eessa akka deemu nutti himaa. Geejjibaa argachuu fi balʼina irratti mariʼachuuf isin gargaarra."],
  [
    "Location is approximate, not exact.",
    "የተጠቀሰው ቦታ ግምታዊ ነው፤ ትክክለኛ ቦታን አያሳይም።",
    "Bakkeeffamni tilmaama; iddoo sirrii hin agarsiisu."],
  [
    "The replacement truck’s assigned driver takes over. Earlier updates remain; a new location update is needed.",
    "የምትኩ መኪና ሹፌር ሥራውን ይረከባል። ያለፉ መረጃዎች ይቀመጣሉ፤ አዲስ የመገኛ መረጃ ያስፈልጋል።",
    "Konkolaachisaan konkolaataa bakka buʼuu hojii fudhata. Odeeffannoon duraanii ni tura; bakkeeffama haaraa qooduun barbaachisa."],
  [
    "The reported area cannot be shown on the map.",
    "የተጠቀሰውን አካባቢ በካርታው ማሳየት አልተቻለም።",
    "Naannoo ibsame kaartaa irratti agarsiisuun hin dandaʼamne."],
  [
    "This is my photo. I agree to show it publicly on Loadgistic.",
    "ይህ የእኔ ፎቶ ነው። በLoadgistic በይፋ እንዲታይ እስማማለሁ።",
    "Kun suuraa koo ti. Loadgistic irratti ifatti akka mulʼatu nan hayyama."],
  [
    "This link cannot be opened",
    "ይህን ሊንክ መክፈት አይቻልም",
    "Hidhaa kana banuun hin dandaʼamu"],
  [
    "This shipment is closed.",
    "ይህ ጭነት ተዘግቷል።",
    "Feʼumsi kun cufameera."],
  [
    "This shipment is closed. Its history is retained.",
    "ይህ ጭነት ተዘግቷል። ታሪኩ ተቀምጧል።",
    "Feʼumsi kun cufameera. Seenaan isaa eegameera."],
  [
    "This truck is no longer available in your workspace.",
    "ይህ መኪና በሥራ መዳረሻዎ ውስጥ አይገኝም።",
    "Konkolaataan kun bakka hojii keessanii keessatti hin jiru."],
  [
    "Tracking recipients",
    "የክትትል ተቀባዮች",
    "Fudhattoota hordoffii"],
  [
    "Transfer reference",
    "የማስተላለፊያ ቁጥር",
    "Lakkoofsa dabarsaa"],
  [
    "Truck and assigned driver",
    "መኪናና የተመደበ ሹፌር",
    "Konkolaataa fi konkolaachisaa ramadame"],
  [
    "Truck covered by this permission",
    "ፈቃዱ የሚመለከተው መኪና",
    "Konkolaataa hayyamni ilaallatu"],
  [
    "Type DEACTIVATE to confirm",
    "ለማረጋገጥ DEACTIVATE ይጻፉ",
    "Mirkaneessuuf DEACTIVATE barreessaa"],
  [
    "Update attached trailer",
    "የተገጠመ ተሳቢ ቀይር",
    "Tireelara hidhame jijjiiri"],
  [
    "Update history",
    "የመረጃ ለውጥ ታሪክ",
    "Seenaa odeeffannoo"],
  [
    "Update tracking",
    "የክትትል መረጃ አዘምን",
    "Hordoffii haaromsi"],
  [
    "Updates come from your transporter. Confirm timing and transport arrangements directly with them.",
    "ወቅታዊ መረጃው ከአጓጓዥዎ ይመጣል። ጊዜና የትራንስፖርት ዝግጅቶችን በቀጥታ ከእሱ ጋር ያረጋግጡ።",
    "Odeeffannoon haaraa geejjibaa keessan irraa dhufa. Yeroo fi qophii geejjibaa kallattiin isaan waliin mirkaneeffadhaa."],
  [
    "Use another email or resend",
    "ሌላ ኢሜይል ተጠቀም ወይም እንደገና ላክ",
    "Iimeelii biraa fayyadami ykn irra deebiʼii ergi"],
  [
    "Verify current email",
    "ወቅታዊ ኢሜይል አረጋግጥ",
    "Iimeelii amma jiru mirkaneessi"],
  [
    "View capacity on map",
    "የጭነት ቦታን በካርታ ተመልከት",
    "Iddoo feʼumsaa kaartaa irratti ilaali"],
  [
    "View profile",
    "መገለጫ ተመልከት",
    "Fuula ilaali"],
  [
    "View updates",
    "ወቅታዊ መረጃ ተመልከት",
    "Odeeffannoo haaraa ilaali"],
  [
    "We can call this number if you leave the chat. No email or account needed.",
    "ውይይቱን ከተዉ በዚህ ቁጥር ልንደውልልዎ እንችላለን። ኢሜይል ወይም መለያ አያስፈልግም።",
    "Haasawa yoo dhiiftan lakkoofsa kanaan isin bilbiluu dandeenya. Iimeelii ykn herregni hin barbaachisu."],
  [
    "When off, customers cannot find your profile or shared truck signals.",
    "ሲዘጋ ደንበኞች መገለጫዎንና የተጋሩ የመኪና መረጃዎችን ማግኘት አይችሉም።",
    "Yeroo cufamu maamiltoonni fuula keessanii fi odeeffannoo konkolaataa qoodame argachuu hin dandaʼan."],
  [
    "While going to pickup or on the way, this screen updates your approximate location every 10 minutes. Updates pause when you leave this screen or lock your phone. You can also share it now.",
    "ወደ መጫኛ ሲሄዱ ወይም ጭነት እያጓጓዙ ይህ ገጽ በየ10 ደቂቃው ግምታዊ መገኛዎን ያዘምናል። ገጹን ሲተዉ ወይም ስልክዎን ሲቆልፉ ማዘመኑ ይቆማል። አሁንም ማጋራት ይችላሉ።",
    "Gara feʼumsaa yeroo deemtan ykn feʼumsa geejjibdan, fuulli kun daqiiqaa 10tti bakkeeffama tilmaamaa keessan haaromsa. Fuula kana yoo dhiiftan ykn bilbila cufattan ni dhaabbata. Amma illee qooduu dandeessu."],
  [
    "Workspace access is limited",
    "የሥራ መዳረሻዎ የተገደበ ነው",
    "Seensi hojii keessanii daangeffameera"],
  [
    "You can assign a truck immediately. The driver verifies their email when signing in.",
    "መኪና ወዲያውኑ መመደብ ይችላሉ። ሹፌሩ ሲገባ ኢሜይሉን ያረጋግጣል።",
    "Konkolaataa battalumatti ramaduu dandeessu. Konkolaachisaan yeroo seenu iimeelii isaa mirkaneessa."],
  [
    "You can still explore trucks with published capacity.",
    "የታተመ የጭነት ቦታ ያላቸውን መኪናዎች ማየት አሁንም ይችላሉ።",
    "Konkolaattota iddoo feʼumsaa isaanii maxxanfame ilaaluu ammallee dandeessu."],
  [
    "Your documents",
    "የእርስዎ ሰነዶች",
    "Sanadoota keessan"],
  [
    "Your email",
    "የእርስዎ ኢሜይል",
    "Iimeelii keessan"],
  [
    "Your email code signs you in securely. No password needed.",
    "በኢሜይል በሚላክ ኮድ በደህና ይገባሉ። የይለፍ ቃል አያስፈልግም።",
    "Koodii iimeeliin ergamuun nageenyaan seentu. Jechi iccitii hin barbaachisu."],
  [
    "Your exact position stays on your phone. Choose the approximate radius to share.",
    "ትክክለኛ መገኛዎ በስልክዎ ላይ ብቻ ይቆያል። ለማጋራት የሚፈልጉትን ግምታዊ ራዲየስ ይምረጡ።",
    "Bakkeeffamni sirrii keessan bilbila keessan irratti qofa tura. Raadiyeesii tilmaamaa qooduu barbaaddan filadhaa."],
  [
    "Your fleet owner can enable Tracking access for you.",
    "የመኪናዎች ባለቤት የክትትል ፈቃድ ሊሰጥዎ ይችላል።",
    "Abbaan konkolaattotaa hayyama hordoffii isiniif kennuu dandaʼa."],
  [
    "Your fleet owner manages capacity. You can share location and change your duty status.",
    "የጭነት ቦታን ባለቤቱ ያስተዳድራል። መገኛዎን ማጋራትና በሥራ ላይ መሆንዎን መቀየር ይችላሉ።",
    "Iddoo feʼumsaa abbaan konkolaattotaa bulcha. Bakkeeffama qooduu fi haala hojii keessanii jijjiiruu dandeessu."],
  [
    "Your image appears on your published transporter profile.",
    "ምስልዎ በታተመው የአጓጓዥ መገለጫ ላይ ይታያል።",
    "Suuraan keessan fuula geejjibaa maxxanfame irratti mulʼata."],
  [
    "Your login email and phone remain private. Choose which business contact details customers can see.",
    "የመግቢያ ኢሜይልዎና ስልክዎ በግል ይቆያሉ። ደንበኞች ሊያዩት የሚችሉትን የንግድ አድራሻ ይምረጡ።",
    "Iimeeliin seensaa fi bilbilli keessan dhuunfaa taʼanii turu. Odeeffannoo quunnamtii hojii maamiltoonni argan filadhaa."],
  [
    "Your request details are saved on this phone. Retrying checks the same request without creating a duplicate.",
    "ዝርዝር ጥያቄዎ በዚህ ስልክ ተቀምጧል። እንደገና ሲሞክሩ አዲስ ጥያቄ ሳይፈጥር ያንኑ ያረጋግጣል።",
    "Balʼinni gaaffii keessanii bilbila kana irratti kuufameera. Irra deebiʼuun gaaffii walfakkaataa mirkaneessa; lama hin uumu."],
  [
    "Your review",
    "የእርስዎ ግምገማ",
    "Yaada keessan"],
  [
    "Your transporter profile is not published yet. Complete it so customers can see eligible trucks you share with them.",
    "የአጓጓዥ መገለጫዎ ገና አልታተመም። ደንበኞች የሚያጋሯቸውን መኪናዎች እንዲያዩ ያጠናቅቁት።",
    "Fuulli geejjibaa keessan hin maxxanfamne. Maamiltoonni konkolaattota qooddan akka argan xumuraa."],
  [
    "Send code",
    "ኮድ ላክ",
    "Koodii ergi"],
  [
    "Enter the code sent to {email}.",
    "ወደ {email} የተላከውን ኮድ ያስገቡ።",
    "Koodii gara {email} ergame galchaa."],
  [
    "Fleet driver invitation for {name}",
    "ለ{name} የተላከ የተሽከርካሪ ቡድን ሹፌር ግብዣ",
    "Affeerraa konkolaachisaa garee konkolaattotaa {name}f ergame"],
  [
    "Selected: {status}",
    "የተመረጠ፦ {status}",
    "Filatame: {status}"],
  [
    "Save: {status}",
    "አስቀምጥ፦ {status}",
    "Kuusi: {status}"],
  [
    "Pickup: {date}",
    "የመጫኛ ቀን፦ {date}",
    "Guyyaa feʼuu: {date}"],
  [
    "Delivery: {date}",
    "የማድረሻ ቀን፦ {date}",
    "Guyyaa geessuu: {date}"],
  [
    "What happened? (required)",
    "ምን ተፈጠረ? (ያስፈልጋል)",
    "Maal taʼe? (barbaachisaa)"],
  [
    "Update note (optional)",
    "የማዘመኛ ማስታወሻ (ከፈለጉ)",
    "Yaada odeeffannoo haaraa (yoo barbaaddan)"],
  [
    "Saving this travel step also shares your approximate phone location.",
    "ይህን የጉዞ ደረጃ ሲያስቀምጡ ግምታዊ መገኛዎም ይጋራል።",
    "Tarkaanfii imalaa kana kuusuun bakkeeffama tilmaamaa bilbila keessanii qooda."],
  [
    "The assigned driver must save this travel step from their phone.",
    "ይህን የጉዞ ደረጃ የተመደበው ሹፌር ከራሱ ስልክ ማስቀመጥ አለበት።",
    "Tarkaanfii imalaa kana konkolaachisaan ramadame bilbila isaa irraa kuusuu qaba."],
  [
    "Reviewed {date}.",
    "በ{date} ተገምግሟል።",
    "Guyyaa {date} sakattaʼame."],
  [
    "Expires {date}.",
    "በ{date} ያበቃል።",
    "Guyyaa {date} xumurama."],
  [
    "Confirm current originals and operating authority directly.",
    "ወቅታዊ ዋና ሰነዶችንና የሥራ ፈቃድን በቀጥታ ያረጋግጡ።",
    "Sanada jalqabaa yeroo ammaa fi hayyama hojii kallattiin mirkaneeffadhaa."],
  [
    "My fleet",
    "የእኔ መኪናዎችና ሹፌሮች",
    "Konkolaattotaa fi konkolaachistoota koo"],
  [
    "Hide weekly themes",
    "የሳምንቱን ዓይነቶች ደብቅ",
    "Gosoota torbanii dhoksi"],
  [
    "Weekly themes",
    "የሳምንቱ ዓይነቶች",
    "Gosoota torbanii"],
  [
    "Hide schedule",
    "መርሐ ግብር ደብቅ",
    "Sagantaa dhoksi"],
  [
    "Truck showcase",
    "የመኪና ትውውቅ",
    "Dhiyeessa konkolaataa"],
  [
    "View photo proof",
    "የፎቶ ማስረጃ ተመልከት",
    "Ragaa suuraa ilaali"],
  [
    "Business license",
    "የንግድ ፈቃድ",
    "Hayyama daldalaa"],
  [
    "Ownership or permission to use",
    "ባለቤትነት ወይም የመጠቀም ፈቃድ",
    "Abbummaa ykn hayyama itti fayyadamuu"],
  [
    "Review expired",
    "የግምገማ ጊዜው አልፏል",
    "Yeroon sakattaʼinsaa darbeera"],
  [
    "Not approved",
    "አልጸደቀም",
    "Hin mirkanoofne"],
  [
    "Awaiting review",
    "ግምገማ በመጠባበቅ ላይ",
    "Sakattaʼinsa eeggachaa"],
  [
    "Ready to start",
    "ለመጀመር ዝግጁ",
    "Jalqabuuf qophaaʼe"],
  [
    "On the way",
    "በመንገድ ላይ",
    "Karaa irra jira"],
  [
    "Issue reported",
    "ችግር ተጠቅሷል",
    "Rakkoon gabaafameera"],
  [
    "Cancelled",
    "ተሰርዟል",
    "Haqameera"]
,
[
  "Boundary city",
  "የአካባቢው ዳር ከተማ",
  "Magaalaa daangaa naannoo"],
[
  "Route city",
  "የመስመሩ ከተማ",
  "Magaalaa karaa irra"],
[
  "Capacity updated {date}",
  "የጭነት ቦታ መረጃ፦ {date}",
  "Odeeffannoon iddoo feʼumsaa haaromfame: {date}"],
[
  "Location updated {date}",
  "አካባቢ የተዘመነው፦ {date}",
  "Bakki haaromfame: {date}"],
[
  "No driver location shared yet",
  "ሹፌሩ አካባቢውን ገና አላጋራም",
  "Konkolaachisaan bakka isaa hin qoodne"],
[
  "No location shared yet.",
  "አካባቢ ገና አልተጋራም።",
  "Bakki ammaaf hin qoodamne."],
[
  "Around {place}",
  "በ{place} አካባቢ",
  "Naannoo {place}"],
[
  "Updating truck location…",
  "የመኪናው አካባቢ እየተዘመነ ነው…",
  "Bakki konkolaataa haaromaa jira…"],
[
  "Your approximate location updates every 10 minutes while Home or Truck capacity is open. Updates pause when you leave or lock your phone.",
  "መነሻ ወይም የጭነት ቦታ ገጽ ክፍት ሲሆን፣ ግምታዊ አካባቢዎ በየ10 ደቂቃው ይዘመናል። ገጹን ሲለቁ ወይም ስልኩን ሲቆልፉ ይቆማል።",
  "Fuulli jalqabaa ykn iddoo feʼumsaa banaa yeroo taʼu, bakki tilmaamame keessan daqiiqaa 10tti haaroma. Fuula kana keessaa yoo baatan ykn bilbila cufattan ni dhaabata."],
 ["TikTok Live", "የTikTok ቀጥታ ስርጭት", "Tamsaasa kallattii TikTok"],
 ["No TikTok LIVE broadcast planned today", "ዛሬ የTikTok LIVE ስርጭት አልታቀደም", "Harʼa tamsaasi LIVE TikTok hin karoorfamne"],
 ["TikTok LIVE broadcast is on now", "የTikTok LIVE ስርጭት አሁን በቀጥታ እየተላለፈ ነው", "Tamsaasi LIVE TikTok amma kallattiin tamsaʼaa jira"],
 ["TikTok LIVE broadcast planned · {time} EAT", "የTikTok LIVE ስርጭት ታቅዷል · {time} EAT", "Tamsaasi LIVE TikTok karoorfameera · {time} EAT"],
 ["TikTok LIVE broadcast ended today", "የዛሬው የTikTok LIVE ስርጭት አብቅቷል", "Tamsaasi LIVE TikTok harʼaa xumurameera"],
 ["Watch live on TikTok", "በTikTok LIVE ላይ ይመልከቱ", "TikTok LIVE irratti ilaali"],
 ["View on TikTok", "በTikTok ይመልከቱ", "TikTok irratti ilaali"],
 ["Fresh photo required", "አዲስ ፎቶ ያስፈልጋል", "Suuraan haaraan barbaachisa"],
 ["Selected proof photo", "የተመረጠ የማስረጃ ፎቶ", "Suuraa ragaa filatame"],
 ["Shipment photo proof", "የጭነት ፎቶ ማስረጃ", "Ragaa suuraa feʼumsaa"],
 ["The assigned driver takes the photo and saves the step.", "የተመደበው ሹፌር ፎቶውን አንስቶ ደረጃውን ይመዘግባል።", "Konkolaachisaan ramadame suuraa kaasa, tarkaanfiis galmeessa."],
 ["Take a fresh photo to record loading or unloading.", "ጭነት ሲጫን ወይም ሲወርድ ለመመዝገብ አዲስ ፎቶ ያንሱ።", "Feʼuu ykn buusuu galmeessuuf suuraa haaraa kaasi."]
];
