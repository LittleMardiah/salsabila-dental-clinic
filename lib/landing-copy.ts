import { FAQ_ITEMS } from '@/lib/ui-theme'

export type LandingLang = 'id' | 'en'

export type LandingTreatment = {
  num: string
  lead: string
  accent: string
  desc: string
  image: string
  imageAlt: string
  gridSlot: string
}

export type LandingTooth = {
  code: string
  name: string
  status: string
  note: string
}

export type LandingPatientNote = {
  quote: string
  name: string
  treatment: string
}

export type LandingFaqItem = {
  num: string
  question: string
  answer: string
}

export const LANDING_COPY = {
  id: {
    skipLink: 'Lompat ke konten utama',
    navAria: 'Navigasi bagian halaman',
    langAria: 'Pilih bahasa halaman',
    nav: [
      { href: '#tentang', label: 'Tentang' },
      { href: '#layanan', label: 'Layanan' },
      { href: '#keunggulan', label: 'Keunggulan' },
      { href: '#pengalaman', label: 'Pengalaman' },
      { href: '#dokter', label: 'Dokter' },
      { href: '#pertanyaan-umum', label: 'Q&A' },
    ],
    header: {
      patientPortal: 'Portal Pasien',
      patientShort: 'Pasien',
      admin: 'Admin',
    },
    hero: {
      imgAlt: 'Senyum sehat pasien Salsabila Dental Clinic dalam pencahayaan hangat',
      open: 'Klinik Buka Hari Ini',
      closed: 'Klinik Sedang Tutup',
      line1: 'Senyum Sehat,',
      line2: 'Komitmen Kami',
      accentLine1: 'untuk',
      accentLine2: 'Kenyamanan Anda',
      subtitle:
        'Perawatan gigi profesional bersama drg. Salsabila yang mengutamakan ketenangan dan presisi, lengkap dengan pantauan antrean langsung serta rekam medis 32 gigi.',
      primaryCta: 'Pantau Antrean Anda',
      secondaryCta: 'Buka Portal Pasien',
      serving: 'Sedang dilayani',
      waiting: 'Menunggu',
      totalToday: 'Total hari ini',
      checkToken: 'Cek kode token 6 karakter',
      syncing: 'Menyelaraskan...',
    },
    about: {
      eyebrow: 'Tentang',
      p1: 'Di Salsabila Dental Clinic, kami menghadirkan',
      p1Accent: 'perawatan gigi yang tenang dan teliti',
      p2: 'dalam ruang klinik yang hangat. Setiap tindakan didukung standar sterilisasi penuh',
      p2Accent: 'serta antrean dan rekam medis digital.',
      imgAlt: 'Ruang perawatan Salsabila Dental Clinic bernuansa Warm Alabaster dan Dusty Rose',
      badge: 'Ruang Perawatan Nyaman & Steril',
      body: 'Kami merancang alur kunjungan yang tidak terburu-buru—mulai dari ketepatan antrean melalui ponsel hingga catatan kondisi setiap gigi yang selalu bisa Anda buka kembali di Portal Pasien.',
      linkPortal: 'Jelajahi Portal Pasien',
      linkQueue: 'Pantau antrean hari ini',
    },
    services: {
      eyebrow: 'Layanan',
      titleLine1: 'Merawat Senyum',
      titlePrefix: 'dengan',
      titleAccent: 'Perawatan Modern',
      subtitle:
        'Arahkan kursor atau ketuk salah satu layanan untuk melihat ringkasan tindakan dan akses cepat pantauan antrean klinik.',
      actionLabel: 'Pantau Antrean',
      tapHint: 'Lihat ringkasan tindakan',
      items: [
        {
          num: '(01)',
          lead: 'Pemeriksaan',
          accent: '& Konsultasi',
          desc: 'Evaluasi menyeluruh kondisi gigi, gusi, dan rencana perawatan yang dijelaskan secara terbuka.',
          image: '/images/services/service-01.svg',
          imageAlt: 'Ilustrasi kaca mulut pemeriksaan gigi',
          gridSlot: 'lg:col-start-1',
        },
        {
          num: '(02)',
          lead: 'Pembersihan',
          accent: 'Karang Gigi',
          desc: 'Scaling lembut untuk menjaga kesehatan gusi, mencegah radang, dan menyegarkan rongga mulut.',
          image: '/images/services/service-02.svg',
          imageAlt: 'Ilustrasi pembersihan karang gigi',
          gridSlot: 'lg:col-start-3',
        },
        {
          num: '(03)',
          lead: 'Tambal Gigi',
          accent: '& Restorasi',
          desc: 'Perbaikan gigi berlubang dengan warna natural dan kontur gigitan yang nyaman.',
          image: '/images/services/service-03.svg',
          imageAlt: 'Ilustrasi restorasi dan tambal gigi estetik',
          gridSlot: 'lg:col-start-2',
        },
        {
          num: '(04)',
          lead: 'Perawatan',
          accent: 'Saluran Akar',
          desc: 'Penanganan infeksi mendalam secara teliti untuk mempertahankan gigi asli Anda.',
          image: '/images/services/service-04.svg',
          imageAlt: 'Ilustrasi perawatan saluran akar gigi',
          gridSlot: 'lg:col-start-3',
        },
        {
          num: '(05)',
          lead: 'Pencabutan',
          accent: 'Gigi Aman',
          desc: 'Prosedur terukur dengan kenyamanan pasien sebagai prioritas dan panduan pemulihan jelas.',
          image: '/images/services/service-05.svg',
          imageAlt: 'Ilustrasi perawatan dan pencabutan gigi aman',
          gridSlot: 'lg:col-start-1',
        },
        {
          num: '(06)',
          lead: 'Kontrol',
          accent: '& Evaluasi Rutin',
          desc: 'Pemantauan berkala dengan jadwal kontrol berikutnya yang tersimpan rapi di Portal Pasien.',
          image: '/images/services/service-06.svg',
          imageAlt: 'Ilustrasi jadwal kontrol rutin pasien',
          gridSlot: 'lg:col-start-2',
        },
      ] satisfies LandingTreatment[],
    },
    why: {
      eyebrow: 'Keunggulan',
      titleAccent: 'Solusi Klinis',
      titleLine2: 'dengan Sentuhan Digital',
      subtitle:
        'Memilih klinik gigi yang tepat membuat setiap kunjungan terasa lebih tenang. Berikut tiga pilar utama pelayanan Salsabila Dental Clinic.',
      card1: {
        watermark: 'Sterilisasi & Presisi Klinis',
        tag: '(Presisi & Steril)',
        title: 'Ruang Perawatan Tenang & Sterilisasi Penuh',
        desc: 'Seluruh instrumen melewati protokol sterilisasi ketat antar-pasien dalam suasana ruang klinik bernuansa hangat untuk membantu meredakan kecemasan.',
        imgAlt: 'Interior ruang perawatan Salsabila Dental Clinic',
      },
      card2: {
        watermark: 'Antrean Transparan Live',
        tag: '(Pantau dari Ponsel)',
        title: 'Antrean Langsung dengan Kode Token',
        desc: 'Masukkan kode token 6 karakter dari staf resepsionis untuk melihat nomor yang sedang dipanggil dan posisi antrean Anda secara langsung.',
        tokenLabel: 'Kode Token 6 Karakter',
        servingShort: 'Dilayani',
        waitingShort: 'Menunggu',
        cta: 'Masuk ke Papan Antrean',
      },
      card3: {
        watermark: 'Portal Pasien & 32 Gigi',
        tag: '(Arsip Medis Digital)',
        title: 'Peta 32 Gigi, Rekam Medis & Jadwal Kontrol',
        desc: 'Pilih nomor gigi di samping untuk melihat contoh ringkasan catatan klinis yang tersimpan di Portal Pasien Anda.',
        toothPrefix: 'Gigi',
        toothAriaPrefix: 'Pratinjau gigi',
        cta: 'Buka Portal Pasien',
      },
      teeth: [
        {
          code: '14',
          name: 'Geraham Kecil Kanan Atas',
          status: 'Terawat',
          note: 'Riwayat pemeriksaan dan kondisi permukaan gigi tersimpan rapi di peta 32 gigi.',
        },
        {
          code: '13',
          name: 'Gigi Taring Kanan Atas',
          status: 'Sehat',
          note: 'Struktur enamel terpantau baik dan tercatat dalam riwayat kunjungan rutin.',
        },
        {
          code: '12',
          name: 'Gigi Seri Samping Kanan',
          status: 'Sehat',
          note: 'Terhubung langsung dengan catatan evaluasi klinis drg. Salsabila.',
        },
        {
          code: '11',
          name: 'Gigi Seri Tengah Kanan',
          status: 'Terdokumentasi',
          note: 'Dokumentasi tindakan dan jadwal kontrol berikutnya dapat dibuka kapan saja.',
        },
        {
          code: '21',
          name: 'Gigi Seri Tengah Kiri',
          status: 'Sehat',
          note: 'Riwayat perawatan sebelumnya mudah ditinjau ulang sebelum kunjungan lanjutan.',
        },
        {
          code: '22',
          name: 'Gigi Seri Samping Kiri',
          status: 'Sehat',
          note: 'Pemantauan kebersihan dan jadwal kontrol tercatat otomatis di akun pasien.',
        },
        {
          code: '23',
          name: 'Gigi Taring Kiri Atas',
          status: 'Terawat',
          note: 'Akses aman melalui Portal Pasien untuk melihat perkembangan tiap kunjungan.',
        },
        {
          code: '24',
          name: 'Geraham Kecil Kiri Atas',
          status: 'Terdokumentasi',
          note: 'Arsip medis resmi drg. Salsabila tersusun jelas per nomor gigi.',
        },
      ] satisfies LandingTooth[],
    },
    experience: {
      eyebrow: 'Pengalaman Pasien',
      titleLine1: 'Di Balik Setiap Senyum,',
      titleAccent: 'Ada Pengalaman yang Tenang',
      subtitle:
        'Kenyamanan, kejelasan, dan ketenangan yang dirasakan pasien selama menjalani perawatan di Salsabila Dental Clinic.',
      clinicImgAlt: 'Suasana ruang tunggu dan perawatan Salsabila Dental Clinic',
      smileImgAlt: 'Senyum hangat pasien setelah perawatan di Salsabila Dental Clinic',
      notes: [
        {
          quote:
            'Scaling terasa sangat lembut dan tidak bikin ngilu. Penjelasan drg. Salsabila sebelum dan sesudah tindakan membuat saya jauh lebih tenang.',
          name: 'Nadia P.',
          treatment: 'Pembersihan Karang Gigi',
        },
        {
          quote:
            'Fitur pantau antrean dengan kode token sangat membantu. Saya bisa memantau giliran dari ponsel dan datang tepat waktu tanpa menunggu lama.',
          name: 'Raka S.',
          treatment: 'Pemeriksaan & Tambal Gigi',
        },
        {
          quote:
            'Ruang kliniknya bersih, hangat, dan tidak terasa kaku seperti klinik pada umumnya. Perawatan saluran akar berjalan nyaman sampai tuntas.',
          name: 'Dewi A.',
          treatment: 'Perawatan Saluran Akar',
        },
        {
          quote:
            'Selesai kontrol saya bisa langsung melihat catatan peta 32 gigi dan jadwal kunjungan berikutnya di Portal Pasien. Sangat rapi dan jelas.',
          name: 'Fajar M.',
          treatment: 'Kontrol & Evaluasi Rutin',
        },
      ] satisfies LandingPatientNote[],
    },
    doctor: {
      eyebrow: 'Dokter',
      statementLead: 'Praktik kami berdedikasi menghadirkan perawatan yang',
      statementAccent: 'personal, tenang, dan berkualitas',
      statementEnd: 'bagi setiap pasien.',
      role: 'Dokter Gigi Penanggung Jawab',
      specLabel: '(Fokus Perawatan)',
      specs: ['Pemeriksaan Rutin', 'Scaling', 'Konservasi Gigi', 'Saluran Akar'],
      imgAlt: 'Potret drg. Salsabila tersenyum menghadap kamera di ruang klinik',
      bio: 'drg. Salsabila mengutamakan pendekatan komunikatif dan tidak terburu-buru di setiap sesi perawatan. Seluruh kondisi gigi, tindakan yang dilakukan, dan rencana kontrol didokumentasikan rapi agar pasien mudah memantaunya.',
      standards: [
        'Sterilisasi instrumen klinis antar-pasien',
        'Arsip peta 32 gigi & jadwal kontrol digital',
      ],
      portalAria: 'Buka Portal Pasien drg. Salsabila',
    },
    faq: {
      eyebrow: 'Q&A Kunjungan',
      titleLead: 'Pertanyaan yang',
      titleAccent: 'sering ditanyakan',
      subtitle:
        'Ringkasan mengenai kode token antrean, kenyamanan ruang tunggu, dan standar klinis Salsabila Dental Clinic.',
      items: FAQ_ITEMS satisfies LandingFaqItem[],
    },
    closing: {
      imgAlt: 'Pasien tersenyum nyaman dengan nuansa hangat Dusty Rose',
      titleLine1: 'Perawatan Gigi,',
      titleAccent: 'Lebih Tenang.',
      subtitle:
        'Pantau giliran antrean hari ini menggunakan kode token, atau buka Portal Pasien untuk meninjau rekam medis dan jadwal kontrol Anda.',
      primaryCta: 'Pantau Antrean Anda',
      secondaryCta: 'Buka Portal Pasien',
    },
    footer: {
      tagline:
        'Praktik dokter gigi drg. Salsabila — pemantauan antrean langsung, rekam medis 32 gigi, dan jadwal kontrol pasien dalam satu tempat.',
      navTitle: 'Navigasi',
      accessTitle: 'Akses Layanan',
      navLinks: [
        { href: '#tentang', label: 'Tentang Klinik' },
        { href: '#layanan', label: 'Layanan Perawatan' },
        { href: '#keunggulan', label: 'Keunggulan' },
        { href: '#dokter', label: 'Profil Dokter' },
        { href: '#pertanyaan-umum', label: 'Q&A Kunjungan' },
      ],
      accessQueue: 'Pantau Antrean',
      accessPortal: 'Portal Pasien',
      accessAdmin: 'Akses Admin',
      copyrightRight: 'Layanan Antrean & Rekam Medis Pasien',
    },
  },
  en: {
    skipLink: 'Skip to main content',
    navAria: 'Page section navigation',
    langAria: 'Select page language',
    nav: [
      { href: '#tentang', label: 'About' },
      { href: '#layanan', label: 'Services' },
      { href: '#keunggulan', label: 'Why Us' },
      { href: '#pengalaman', label: 'Stories' },
      { href: '#dokter', label: 'Doctor' },
      { href: '#pertanyaan-umum', label: 'Q&A' },
    ],
    header: {
      patientPortal: 'Patient Portal',
      patientShort: 'Portal',
      admin: 'Admin',
    },
    hero: {
      imgAlt: 'Healthy patient smile at Salsabila Dental Clinic in warm lighting',
      open: 'Clinic Open Today',
      closed: 'Clinic Currently Closed',
      line1: 'Your Smile,',
      line2: 'Our Commitment',
      accentLine1: 'to Calm',
      accentLine2: 'Precision',
      subtitle:
        'Professional dental care with drg. Salsabila built around comfort and precision—paired with live queue tracking and your 32-tooth digital health record.',
      primaryCta: 'Track Your Queue',
      secondaryCta: 'Open Patient Portal',
      serving: 'Now serving',
      waiting: 'Waiting',
      totalToday: 'Total today',
      checkToken: 'Check 6-character token',
      syncing: 'Syncing...',
    },
    about: {
      eyebrow: 'About',
      p1: 'At Salsabila Dental Clinic, we deliver',
      p1Accent: 'calm and attentive dental care',
      p2: 'in a warm, welcoming environment. Every visit pairs full clinical sterilization',
      p2Accent: 'with live queue tracking and digital records.',
      imgAlt: 'Salsabila Dental Clinic treatment room in Warm Alabaster and Dusty Rose',
      badge: 'Calm & Sterile Treatment Room',
      body: 'We design every visit to feel unhurried—from tracking your live turn right from your phone to reviewing your 32-tooth chart and follow-up schedule inside the Patient Portal.',
      linkPortal: 'Explore Patient Portal',
      linkQueue: 'Check today’s queue',
    },
    services: {
      eyebrow: 'Services',
      titleLine1: 'Caring for Smiles',
      titlePrefix: 'with',
      titleAccent: 'Modern Treatments',
      subtitle:
        'Hover or tap any treatment card to preview the care summary and jump straight to live clinic queue tracking.',
      actionLabel: 'Track Queue',
      tapHint: 'View treatment summary',
      items: [
        {
          num: '(01)',
          lead: 'Check-up',
          accent: '& Consultation',
          desc: 'Thorough evaluation of teeth, gums, and a clear, transparent treatment plan.',
          image: '/images/services/service-01.svg',
          imageAlt: 'Minimal dental mirror illustration',
          gridSlot: 'lg:col-start-1',
        },
        {
          num: '(02)',
          lead: 'Gentle',
          accent: 'Dental Scaling',
          desc: 'Careful plaque and tartar removal to protect gum health and keep your smile fresh.',
          image: '/images/services/service-02.svg',
          imageAlt: 'Minimal dental scaling illustration',
          gridSlot: 'lg:col-start-3',
        },
        {
          num: '(03)',
          lead: 'Tooth Filling',
          accent: '& Restoration',
          desc: 'Natural-shade cavity restoration shaped for a smooth, comfortable bite.',
          image: '/images/services/service-03.svg',
          imageAlt: 'Minimal aesthetic tooth restoration illustration',
          gridSlot: 'lg:col-start-2',
        },
        {
          num: '(04)',
          lead: 'Root Canal',
          accent: 'Endodontics',
          desc: 'Precision treatment for deeper tooth infections designed to preserve your natural tooth.',
          image: '/images/services/service-04.svg',
          imageAlt: 'Minimal endodontic care illustration',
          gridSlot: 'lg:col-start-3',
        },
        {
          num: '(05)',
          lead: 'Safe Tooth',
          accent: 'Extraction',
          desc: 'Measured, comfort-first extraction procedures with clear post-visit recovery guidance.',
          image: '/images/services/service-05.svg',
          imageAlt: 'Minimal safe dental extraction illustration',
          gridSlot: 'lg:col-start-1',
        },
        {
          num: '(06)',
          lead: 'Routine Care',
          accent: '& Follow-Up',
          desc: 'Scheduled check-ins with your next visit dates neatly saved in the Patient Portal.',
          image: '/images/services/service-06.svg',
          imageAlt: 'Minimal routine dental follow-up illustration',
          gridSlot: 'lg:col-start-2',
        },
      ] satisfies LandingTreatment[],
    },
    why: {
      eyebrow: 'Why Us',
      titleAccent: 'Clinical Solutions',
      titleLine2: 'with Digital Clarity',
      subtitle:
        'Choosing the right dental clinic makes every visit calmer. Here are three pillars that define Salsabila Dental Clinic.',
      card1: {
        watermark: 'Sterilization & Precision',
        tag: '(Precision & Sterile)',
        title: 'Calm Treatment Space & Full Sterilization',
        desc: 'Every instrument undergoes strict clinical sterilization between patients, paired with a warm interior designed to ease dental anxiety.',
        imgAlt: 'Interior treatment room at Salsabila Dental Clinic',
      },
      card2: {
        watermark: 'Live Transparent Queue',
        tag: '(Track from Phone)',
        title: 'Live Queue Tracking with 6-Char Token',
        desc: 'Enter the 6-character token from reception to view the number currently served and your exact queue position in real time.',
        tokenLabel: '6-Character Patient Token',
        servingShort: 'Serving',
        waitingShort: 'Waiting',
        cta: 'Open Queue Board',
      },
      card3: {
        watermark: 'Patient Portal & 32 Teeth',
        tag: '(Digital Medical Archive)',
        title: '32-Tooth Chart, Records & Follow-Up Schedule',
        desc: 'Select any tooth number on the right to preview how clinical notes are organized inside your Patient Portal.',
        toothPrefix: 'Tooth',
        toothAriaPrefix: 'Preview tooth',
        cta: 'Open Patient Portal',
      },
      teeth: [
        {
          code: '14',
          name: 'Upper Right First Premolar',
          status: 'Treated',
          note: 'Visit history and surface condition are archived cleanly inside your 32-tooth map.',
        },
        {
          code: '13',
          name: 'Upper Right Canine',
          status: 'Healthy',
          note: 'Enamel integrity monitored and logged across your routine check-ups.',
        },
        {
          code: '12',
          name: 'Upper Right Lateral Incisor',
          status: 'Healthy',
          note: 'Linked directly with clinical evaluation notes from drg. Salsabila.',
        },
        {
          code: '11',
          name: 'Upper Right Central Incisor',
          status: 'Documented',
          note: 'Treatment documentation and upcoming follow-up dates are accessible anytime.',
        },
        {
          code: '21',
          name: 'Upper Left Central Incisor',
          status: 'Healthy',
          note: 'Prior care notes are easy to review before your next appointment.',
        },
        {
          code: '22',
          name: 'Upper Left Lateral Incisor',
          status: 'Healthy',
          note: 'Hygiene notes and control dates stay synced to your patient account.',
        },
        {
          code: '23',
          name: 'Upper Left Canine',
          status: 'Treated',
          note: 'Securely view progress across visits via the Patient Portal.',
        },
        {
          code: '24',
          name: 'Upper Left First Premolar',
          status: 'Documented',
          note: 'Official clinical archive by drg. Salsabila organized tooth by tooth.',
        },
      ] satisfies LandingTooth[],
    },
    experience: {
      eyebrow: 'Patient Stories',
      titleLine1: 'Behind Every Smile,',
      titleAccent: 'There’s a Calmer Story',
      subtitle:
        'Comfort, clarity, and peace of mind shared by patients visiting Salsabila Dental Clinic.',
      clinicImgAlt: 'Calm treatment room atmosphere at Salsabila Dental Clinic',
      smileImgAlt: 'Warm smiling patient after visiting Salsabila Dental Clinic',
      notes: [
        {
          quote:
            'The scaling was remarkably gentle with no sharp discomfort. drg. Salsabila explained every step clearly before and after the visit.',
          name: 'Nadia P.',
          treatment: 'Gentle Dental Scaling',
        },
        {
          quote:
            'Tracking the queue with the 6-character token is so convenient. I monitored my turn from my phone and arrived right on time.',
          name: 'Raka S.',
          treatment: 'Check-up & Restoration',
        },
        {
          quote:
            'The clinic feels spotless, warm, and genuinely calming—nothing like an intimidating dental room. My root canal went smoothly.',
          name: 'Dewi A.',
          treatment: 'Root Canal Care',
        },
        {
          quote:
            'Right after my visit I could review my 32-tooth chart and next control schedule inside the Patient Portal. Clear and effortless.',
          name: 'Fajar M.',
          treatment: 'Routine Follow-Up',
        },
      ] satisfies LandingPatientNote[],
    },
    doctor: {
      eyebrow: 'Doctor',
      statementLead: 'Our practice is committed to providing',
      statementAccent: 'personalized, calm, high-quality',
      statementEnd: 'dental care for every patient.',
      role: 'Principal General Dentist',
      specLabel: '(Clinical Focus)',
      specs: ['Routine Check-up', 'Dental Scaling', 'Restorative Care', 'Endodontics'],
      imgAlt: 'Portrait of drg. Salsabila smiling toward the camera in the clinic',
      bio: 'drg. Salsabila prioritizes unhurried communication in every session. Every tooth condition, completed procedure, and follow-up plan is documented cleanly so you always know what comes next.',
      standards: [
        'Full clinical instrument sterilization between patients',
        'Digital 32-tooth chart & follow-up archive',
      ],
      portalAria: 'Open drg. Salsabila Patient Portal',
    },
    faq: {
      eyebrow: 'Visit Q&A',
      titleLead: 'Frequently',
      titleAccent: 'asked questions',
      subtitle:
        'Quick answers on queue access tokens, waiting room comfort, and clinical standards at Salsabila Dental Clinic.',
      items: [
        {
          num: '01',
          question: 'How do I receive my queue tracking token?',
          answer:
            'Once reception registers your visit, the system issues a unique 6-character code (e.g. E4ZEQW). Click "Track Your Queue" and enter your code to follow your turn live.',
        },
        {
          num: '02',
          question: 'Do I need to wait at the clinic from the start of the session?',
          answer:
            'No. You can monitor live queue progress from your phone and arrive closer to your turn, keeping your time and comfort respected.',
        },
        {
          num: '03',
          question: 'What if I haven’t received my token or need scheduling help?',
          answer:
            'Use the "Need Help?" button at the bottom-right corner or message our official clinic WhatsApp at 0813 8753 0407 to reach reception directly.',
        },
        {
          num: '04',
          question: 'What sterilization and comfort standards does the clinic follow?',
          answer:
            'Every instrument goes through full clinical sterilization between patients, paired with a calm, welcoming room designed for relaxed visits.',
        },
      ] satisfies LandingFaqItem[],
    },
    closing: {
      imgAlt: 'Smiling patient in warm Dusty Rose tones',
      titleLine1: 'Dental Care,',
      titleAccent: 'Redefined.',
      subtitle:
        'Track today’s queue with your 6-character token, or open the Patient Portal to review your medical records and upcoming follow-up dates.',
      primaryCta: 'Track Your Queue',
      secondaryCta: 'Open Patient Portal',
    },
    footer: {
      tagline:
        'Dental practice of drg. Salsabila — live queue tracking, 32-tooth medical records, and patient follow-up schedules in one calm place.',
      navTitle: 'Navigation',
      accessTitle: 'Patient Access',
      navLinks: [
        { href: '#tentang', label: 'About Clinic' },
        { href: '#layanan', label: 'Treatments' },
        { href: '#keunggulan', label: 'Why Us' },
        { href: '#dokter', label: 'Doctor Profile' },
        { href: '#pertanyaan-umum', label: 'Visit Q&A' },
      ],
      accessQueue: 'Track Queue',
      accessPortal: 'Patient Portal',
      accessAdmin: 'Admin Access',
      copyrightRight: 'Live Queue & Patient Health Records',
    },
  },
} as const
