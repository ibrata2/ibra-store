// قائمة التطبيقات المدمجة — تستخدمها الصفحة ولوحة الإدارة
export const CATS = [
  ['all', 'الكل'], ['img', 'الصور'], ['av', 'الصوت والفيديو'], ['qr', 'الباركود'], ['text', 'النصوص والأرقام'], ['life', 'الحياة اليومية'], ['off', 'بدون نت'],
];

// كل تطبيق: الملف بمجلد js/tools
export const TOOLS = [
  { id: 'converter', name: 'المحوّل الشامل', e: '🔄', c: '#e60012', cat: 'av', off: 1, d: 'حوّل الفيديو والصوت والصور لأي صيغة — مثل IBMC' },
  { id: 'video-dl', name: 'تحميل فيديو من رابط', e: '⬇️', c: '#0a84ff', cat: 'av', off: 0, d: 'فحص الرابط واختيار الدقة أو MP3 — يوتيوب، انستا، تيك توك وغيرها' },
  { id: 'logo-stamp', name: 'ختم اللوغو', e: '🏷️', c: '#e60012', cat: 'img', off: 1, d: 'حط لوغو أو اسمك على مجموعة صور مرة وحدة' },
  { id: 'sticker', name: 'صانع الستيكر', e: '✂️', c: '#ff6a00', cat: 'img', off: 0, d: 'يشيل خلفية الصورة ويسويها ستيكر بإطار أبيض' },
  { id: 'hide-info', name: 'تمويه المعلومات', e: '🫥', c: '#5b5bd6', cat: 'img', off: 1, d: 'ظلّل على رقم أو وجه بالصورة حتى يتمَوّه' },
  { id: 'sharpen', name: 'توضيح الصور', e: '🔍', c: '#0091ff', cat: 'img', off: 1, d: 'كبّر الصورة ووضّح تفاصيلها' },
  { id: 'beauty', name: 'تنعيم البشرة', e: '✨', c: '#e5489a', cat: 'img', off: 1, d: 'تنعيم البشرة وتفتيح خفيف وتصحيح الألوان' },
  { id: 'mockup', name: 'إطار الموبايل', e: '📱', c: '#30a46c', cat: 'img', off: 1, d: 'ركّب لقطة الشاشة داخل إطار موبايل أنيق' },
  { id: 'compress', icon: '/mini/img/icons/compress.png', name: 'ضغط وتحويل الصور', e: '🗜️', c: '#8e4ec6', cat: 'img', off: 1, d: 'صغّر الحجم، غيّر الأبعاد، وحوّل HEIC إلى JPG' },
  { id: 'photo-place', icon: '/mini/img/icons/photo-place.png', name: 'مكان الصورة', e: '📍', c: '#12a594', cat: 'img', off: 1, d: 'يطلع وين انلكطت الصورة ويفتحها بالخريطة' },
  { id: 'ocr', icon: '/mini/img/icons/ocr.png', name: 'استخراج النص', e: '🔤', c: '#d6409f', cat: 'text', off: 0, d: 'يقرا الكتابة من الصورة (عربي وإنكليزي)' },
  { id: 'vid2audio', icon: '/mini/img/icons/vid2audio.png', name: 'فيديو إلى صوت', e: '🎧', c: '#e54d2e', cat: 'av', off: 1, d: 'طلّع الصوت من أي فيديو بصيغة MP3' },
  { id: 'ringtone', icon: '/mini/img/icons/ringtone.png', name: 'صانع النغمات', e: '🔔', c: '#f76b15', cat: 'av', off: 1, d: 'قص أحلى 30 ثانية من أغنية وسويها نغمة' },
  { id: 'qr-maker', icon: '/mini/img/icons/qr-maker.png', name: 'صانع الباركود', e: '🔳', c: '#141416', cat: 'qr', off: 1, d: 'باركود لرابط، واي فاي، واتساب، أو رقم' },
  { id: 'qr-scan', icon: '/mini/img/icons/qr-scan.png', name: 'قارئ الباركود', e: '📷', c: '#3e63dd', cat: 'qr', off: 1, d: 'اقرا أي باركود من الكاميرا أو من صورة' },
  { id: 'pay-qr', icon: '/mini/img/icons/pay-qr.png', name: 'باركود الدفع', e: '💳', c: '#0d7a4f', cat: 'qr', off: 1, d: 'باركود زين كاش أو كي كارد مالتك بلمسة وحدة' },
  { id: 'amount-words', icon: '/mini/img/icons/amount-words.png', name: 'المبلغ كتابةً', e: '🧾', c: '#ad7f00', cat: 'text', off: 1, d: 'يكتب المبلغ بالحروف للوصولات والفواتير' },
  { id: 'clip-notes', icon: '/mini/img/icons/clip-notes.png', name: 'حافظة النصوص', e: '📋', c: '#6e56cf', cat: 'text', off: 1, d: 'احفظ لحد 100 نص تنسخه وارجعله بأي وقت' },
  { id: 'led', icon: '/mini/img/icons/led.png', name: 'لوحة LED', e: '🔆', c: '#ff2d55', cat: 'life', off: 1, d: 'كتابة متحركة تملي الشاشة، للاستقبال والتشجيع' },
  { id: 'what-eat', icon: '/mini/img/icons/what-eat.png', name: 'شنو ناكل اليوم؟', e: '🍲', c: '#c2410c', cat: 'life', off: 1, d: 'دوّر العجلة وهي تختارلك أكلة عراقية' },
  { id: 'expenses', icon: '/mini/img/icons/expenses.png', name: 'دفتر المصاريف', e: '💸', c: '#16a34a', cat: 'life', off: 1, d: 'سجّل مصروفك بلمستين وشوف مجموع الشهر' },
  { id: 'tasbih', icon: '/mini/img/icons/tasbih.png', name: 'المسبحة', e: '📿', c: '#0f766e', cat: 'life', off: 1, d: 'عدّاد تسبيح مع أذكار واهتزاز' },
  { id: 'date-conv', icon: '/mini/img/icons/date-conv.png', name: 'التاريخ والعمر', e: '📅', c: '#2563eb', cat: 'life', off: 1, d: 'حوّل ميلادي ↔ هجري واحسب عمرك بالضبط' },
];

