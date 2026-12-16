// Recipient-safe mail copy. These messages may go to someone who has no account
// or has chosen a language only on their device. Keep four short language blocks
// and a single shared credential or link. Never translate values from records.
import {LANGUAGES,translateMessage} from './core.js';

const copy = {
 trackingStarted:[
  '{name} started tracking your shipment. Verify this email with one six-digit code to see updates.',
  '{name} የጭነትዎን ክትትል ጀምሯል። የጭነትዎን ሂደት ለማየት ይህን ኢሜይል በባለ ስድስት አሃዝ ኮድ ያረጋግጡ።',
  '{name} hordoffii feʼumsa keessanii jalqabe. Odeeffannoo ilaaluuf imeelii kana koodii dijiitii jaʼaan mirkaneessaa.',
  '{name} wuxuu bilaabay la socodka xamuulkaaga. Iimaylkan ku xaqiiji koodh lix lambar ah si aad u aragto halka xamuulku marayo.',
 ],
 transporter:['Your transporter','አጓጓዥዎ','Geejjibaa keessan','Gaadiidlahaaga'],
 trackingComplete:[
  'Your shipment is marked complete. Sign in to your Loadgistic account to see the delivery record and leave a review.',
  'ጭነትዎ እንደደረሰ ተመዝግቧል። መዝገቡን ለማየትና አስተያየት ለመስጠት ወደ Loadgistic መለያዎ ይግቡ።',
  'Feʼumsi keessan gaʼuu isaa galmaaʼeera. Galmee geejjibaa ilaaluuf fi yaada kennuuf Loadgistic seenaa.',
  'Xamuulkaaga waxaa loo calaamadeeyay inuu gaadhay. Gal akoonkaaga Loadgistic si aad u aragto diiwaanka keenista oo aad qiimayn u bixiso.',
 ],
 trackingCode:[
  'Use this six-digit code within 10 minutes to open the shipment updates shared with this email.',
  'ለዚህ ኢሜይል የተጋራውን የጭነት ሂደት ለማየት ይህን ባለ ስድስት አሃዝ ኮድ በ10 ደቂቃ ውስጥ ያስገቡ።',
  'Odeeffannoo feʼumsaa imeelii kanaaf qoodame ilaaluuf, daqiiqaa 10 keessatti koodii dijiitii jaʼaa kana galchaa.',
  'Isticmaal koodhkan lixda lambar ah 10 daqiiqo gudahood si aad u furto wararka xamuulka ee iimaylkan lala wadaagay.',
 ],
 supportCode:[
  'Use this code to return to your private support conversation.',
  'ወደ ግል የድጋፍ ውይይትዎ ለመመለስ ይህን ኮድ ያስገቡ።',
  'Marii deeggarsa dhuunfaa keessanitti deebiʼuuf koodii kana galchaa.',
  'Isticmaal koodhkan si aad ugu noqoto wada sheekaysigaaga gaarka ah ee taageerada.',
 ],
 capacityReminder:[
  'Open Updates to see which shared vehicle needs a route or space update. Turn off email reminders in Updates.',
  'የመንገድ ወይም የጭነት ቦታ መረጃው መታደስ ያለበትን ተሽከርካሪ ለማየት ዝማኔዎችን ይክፈቱ። አስታዋሾቹን በዝማኔዎች ውስጥ ማጥፋት ይችላሉ።',
  'Konkolaataa daandii ykn bakka feʼumsaa haaromsuu qabu ilaaluuf Oduu Haaraa banaa. Yaadachiistota achumatti dhaabuu dandeessu.',
  'Fur Cusboonaysiinta si aad u aragto gaadhiga u baahan jid ama boos cusub. Halkaas ayaad ka damin kartaa xusuusinnada.',
 ],
 fleetInvite:[
  '{name} invited you to join as a fleet driver. Sign in with this email and choose Join fleet within seven days. Ignore an invitation you weren’t expecting.',
  '{name} የተሽከርካሪዎች ቡድኑን በሾፌርነት እንዲቀላቀሉ ጋብዞዎታል። በዚህ ኢሜይል ገብተው በሰባት ቀናት ውስጥ ቡድኑን ይቀላቀሉ። ግብዣውን ካልጠበቁ ችላ ይበሉ።',
  '{name} akka konkolaachisaatti garee konkolaattotaa akka makamtan isin afeereera. Guyyaa torba keessatti imeelii kanaan seenaatii gareetti makamaa. Afeerraa hin eegne dhiisaa.',
  '{name} wuxuu kugu casuumay inaad ku biirto darawallada gaadiidka. Ku gal iimaylkan oo toddoba maalmood gudahood dooro Ku biir gaadiidka. Iska dhaaf casuumad aadan filanayn.',
 ],
 businessInvite:[
  '{name} invited you to join their team on Loadgistic. Sign in with this email to accept within seven days. Ignore an invitation you weren’t expecting.',
  '{name} በLoadgistic ላይ ቡድናቸውን እንዲቀላቀሉ ጋብዞዎታል። ግብዣውን ለመቀበል በሰባት ቀናት ውስጥ በዚህ ኢሜይል ይግቡ። ግብዣውን ካልጠበቁ ችላ ይበሉ።',
  '{name} Loadgistic irratti garee isaanii akka makamtan isin afeereera. Guyyaa torba keessatti imeelii kanaan seenaatii afeerricha fudhadhaa. Afeerraa hin eegne dhiisaa.',
  '{name} wuxuu kugu casuumay inaad ku biirto kooxdiisa Loadgistic. Ku gal iimaylkan si aad toddoba maalmood gudahood u aqbasho. Iska dhaaf casuumad aadan filanayn.',
 ],
 tracking:['Open Tracking','ክትትልን ይክፈቱ','Hordoffii banaa','Fur Dabagalka'],
 shipments:['Open your shipments','ጭነቶችዎን ይመልከቱ','Feʼumsa keessan ilaalaa','Eeg xamuulkaaga'],
 help:['Open Support','ድጋፍን ይክፈቱ','Deeggarsa banaa','Fur Taageerada'],
 openApp:['Open Loadgistic','Loadgisticን ይክፈቱ','Loadgistic banaa','Fur Loadgistic'],
 invitation:['View invitation','ግብዣውን ይመልከቱ','Afeerricha ilaalaa','Eeg casuumadda'],
 code:['Code','ኮድ','Koodii','Koodh'],
 trackingId:['Tracking ID','የክትትል መለያ','Lakkoofsa hordoffii','Aqoonsiga dabagalka'],
 from:['From','ከ','Irraa','Ka yimid'],
 to:['To','ወደ','Gara','Ku socda'],
 cargo:['Cargo','ጭነት','Feʼumsa','Xamuul'],
 timeline:['Status timeline','የጭነት ሂደት','Seenaa feʼumsaa','Taariikhda xamuulka'],
 CREATED:['Tracking started','ክትትል ተጀምሯል','Hordoffiin jalqabameera','Dabagalka waa la bilaabay'],
 TO_PICKUP:['Going to pickup','ጭነት ወደሚነሳበት ቦታ በጉዞ ላይ','Gara bakka feʼumsaa deemaa jira','Ku socda goobta qaadista'],
 LOADING:['Loading','በመጫን ላይ','Feʼaa jira','Rarid'],
 IN_TRANSIT:['In Transit','በጉዞ ላይ','Imala irra','Safar ku jira'],
 UNLOADING:['Unloading','በማራገፍ ላይ','Buusaa jira','Dejin'],
 COMPLETED:['Completed','ተጠናቋል','Xumurameera','Waa la dhammeeyey'],
 CANCELLED:['Cancelled','ተሰርዟል','Haqameera','La joojiyey'],
 ISSUE:['Issue reported','ችግር ተመዝግቧል','Rakkoon gabaafameera','Dhibaato ayaa la soo sheegay'],
};

export function transactionalMailCopy(key, values = () => ({})) {
  const translations = Object.hasOwn(copy,key) ? copy[key] : null;
  if (!translations) throw new Error('UNKNOWN_TRANSACTIONAL_MAIL_COPY');
  return LANGUAGES.map(({code:locale}, index) => ({
    locale,
    value:translateMessage({},translations[index],values(index)),
  }));
}
