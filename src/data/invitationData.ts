export interface WishEntry {
  id: string;
  name: string;
  address: string;
  message: string;
  createdAt: string;
}

export interface LoveStoryItem {
  id: string;
  title: string;
  date: string;
  description: string;
  imageUrl: string;
}

export interface EventRundownItem {
  id: string;
  title: string;
  date: string;
  time: string;
  address: string;
  mapsUrl: string;
}

export interface BankAccountItem {
  id: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
}

export const JAVANESE_ASSETS = {
  wayangFemale: '/assets/javanese/wayang_f.webp',
  wayangMale: '/assets/javanese/wayang_m.webp',
  wayangGunung: '/assets/javanese/wayang_gunung.webp',
  flowerRed1: '/assets/javanese/flower_red1.webp',
  branchFlower: '/assets/javanese/branch_flower.webp',
  leavesLarge: '/assets/javanese/leaves_large.webp',
  leavesSmall: '/assets/javanese/assets_dreamy_javanese__1_.webp',
  bgCover: '/assets/javanese/Javanese_bg_cover.webp',
  paperizeFull: '/assets/javanese/Javanese_Paperize.webp',
  bangao: '/assets/javanese/Folder_2.webp',
  rose: '/assets/javanese/Folder_3.webp',
  blueFlower: '/assets/javanese/Folder_4.webp',
  orangeBigTree: '/assets/javanese/Folder_5.webp',
  redBigTree: '/assets/javanese/Folder-_4.webp',
  batikCorak: '/assets/javanese/Javanese_Paperize__2_.webp',
  batikLandscape: '/assets/javanese/Javanese_Paperize__7_.webp',
  houseJava: '/assets/javanese/assets_dreamy_javanese.webp',
} as const;

export const INVITATION_DATA = {
  eventId: 'EVENT001',
  coupleTitle: 'Design & Presets',
  coverLabel: 'the wedding of',
  shortDate: '08 . 01 . 2027',
  fullDateLabel: 'Friday, January 8th, 2027',
  targetDateIso: '2027-01-08T09:00:00+07:00',
  venueSummary:
    'Pendopo Agung Keraton Heritage, Jl. Malioboro Selatan No. 88, Yogyakarta',
  venueMapsUrl: 'https://maps.google.com/?q=-7.795580,110.369490',
  musicUrl: '/assets/javanese/bgm.mp3',
  coverPhotos: [
    '/assets/javanese/ref_couple_cover.webp',
    '/assets/aistudio/images__12__62a66490.jpg',
    '/assets/aistudio/images__13__33fb50ec.jpg',
  ],
  separatorPhotos: [
    '/assets/javanese/ref_couple_sep.webp',
    '/assets/aistudio/images__14__dfaf0806.jpg',
    '/assets/javanese/ref_couple_cover.webp',
  ],
  galleryPhotos: [
    '/assets/javanese/ref_couple_cover.webp',
    '/assets/javanese/ref_couple_sep.webp',
    '/assets/javanese/ref_couple_rsvp.webp',
    '/assets/aistudio/images__12__62a66490.jpg',
    '/assets/aistudio/images__13__33fb50ec.jpg',
    '/assets/aistudio/images__14__dfaf0806.jpg',
  ],
  rsvpBackgroundPhoto: '/assets/javanese/ref_couple_rsvp.webp',
  bride: {
    fullName: 'Raden Ajeng Design Putri',
    childOrder: 'Putri Bungsu',
    parents: 'Bpk. H. Suryo Wibowo & Ibu Hj. Ratna Kusuma',
    origin: 'Yogyakarta',
    instagram: '@design.putri',
    instagramUrl: 'https://instagram.com',
  },
  groom: {
    fullName: 'Raden Mas Presets Pratama',
    childOrder: 'Putra Sulung',
    parents: 'Bpk. H. Hartono Wijaya & Ibu Hj. Sari Indah',
    origin: 'Surakarta',
    instagram: '@presets.pratama',
    instagramUrl: 'https://instagram.com',
  },
  quote: {
    arabic:
      'وَمِنْ آيَاتِهِ أَنْ خَلَقَ لَكُمْ مِنْ أَنْفُسِكُمْ أَزْوَاجًا لِتَسْكُنُوا إِلَيْهَا وَجَعَلَ بَيْنَكُمْ مَوَدَّةً وَرَحْمَةً',
    meaning:
      'And of His signs is that He created for you from yourselves mates that you may find tranquillity in them; and He placed between you affection and mercy.',
    source: '(Q.S. Ar-Rum: 21)',
  },
  loveStories: [
    {
      id: 'story-1',
      title: 'First Meet',
      date: '14 February 2022',
      description:
        'Pertemuan sederhana di Yogyakarta menjadi awal kisah kami berdua. Dari percakapan hangat tentang seni dan tradisi, tumbuh rasa saling percaya.',
      imageUrl: '/assets/aistudio/images__12__62a66490.jpg',
    },
    {
      id: 'story-2',
      title: 'Getting Closer',
      date: '20 August 2023',
      description:
        'Seiring waktu berjalan, kami belajar memahami impian masing-masing dan melangkah bersama melewati berbagai musim kehidupan.',
      imageUrl: '/assets/aistudio/images__13__33fb50ec.jpg',
    },
    {
      id: 'story-3',
      title: 'Engagement',
      date: '12 July 2025',
      description:
        'Dengan restu kedua orang tua dan keluarga besar, kami mengikat janji suci lamaran sebagai langkah menuju ikatan pernikahan.',
      imageUrl: '/assets/aistudio/images__14__dfaf0806.jpg',
    },
    {
      id: 'story-4',
      title: 'Wedding Day',
      date: '08 January 2027',
      description:
        'Hari bahagia ketika dua keluarga bersatu dalam doa dan kebahagiaan. Kehadiran Anda menjadi kehormatan terbesar bagi kami.',
      imageUrl: '/assets/javanese/ref_couple_cover.webp',
    },
  ] as LoveStoryItem[],
  preciousMoment: {
    title: 'Precious Moment',
    previewPhoto: '/assets/javanese/ref_couple_sep.webp',
    videoDurationLabel: '02:18',
    quote:
      '"Two souls with but a single thought, two hearts that beat as one."',
    note: 'Tap play to view our prewedding highlight slideshow',
  },
  events: [
    {
      id: 'akad',
      title: 'Marriage Contract',
      date: 'Friday, January 8th, 2027',
      time: '08:00 - 10:00 WIB',
      address:
        'Pendopo Agung Keraton Heritage\nJl. Malioboro Selatan No. 88, Yogyakarta',
      mapsUrl: 'https://maps.google.com/?q=-7.795580,110.369490',
    },
    {
      id: 'resepsi',
      title: 'Wedding Reception',
      date: 'Friday, January 8th, 2027',
      time: '11:00 - 14:00 WIB',
      address:
        'Pendopo Agung Keraton Heritage\nJl. Malioboro Selatan No. 88, Yogyakarta',
      mapsUrl: 'https://maps.google.com/?q=-7.795580,110.369490',
    },
  ] as EventRundownItem[],
  closingMessage:
    'Merupakan suatu kehormatan dan kebahagiaan bagi kami apabila Bapak/Ibu/Saudara/i berkenan hadir untuk memberikan doa restu kepada kedua mempelai.',
  alsoInvite: [
    'Keluarga Besar Bpk. H. Suryo Wibowo',
    'Keluarga Besar Bpk. H. Hartono Wijaya',
    'Sahabat & Rekan Kerja Vowsss Digital',
  ],
  giftNote:
    'Doa restu Anda merupakan karunia terindah bagi kami. Namun apabila berkenan memberikan tanda kasih, dapat disalurkan melalui tautan di bawah ini.',
  bankAccounts: [
    {
      id: 'bca',
      bankName: 'Bank BCA',
      accountNumber: '8820194721',
      accountHolder: 'Design Putri',
    },
    {
      id: 'mandiri',
      bankName: 'Bank Mandiri',
      accountNumber: '1370019283746',
      accountHolder: 'Presets Pratama',
    },
  ] as BankAccountItem[],
  giftAddress: {
    recipient: 'Design & Presets',
    phone: '0812-3456-7890',
    address: 'Jl. Malioboro Selatan No. 88, Keraton, Yogyakarta 55131',
  },
  liveStreaming: {
    title: 'Live Streaming',
    description:
      'Bagi kerabat dan sahabat yang berhalangan hadir secara langsung, silakan bergabung menyaksikan momen sakral kami melalui siaran langsung.',
    url: 'https://youtube.com',
    buttonLabel: 'watch live now',
  },
  initialRsvpCount: 128,
  initialWishes: [
    {
      id: 'wish-init-1',
      name: 'Raka Mahendra',
      address: 'Jakarta Selatan',
      message:
        'Selamat menempuh hidup baru untuk Design & Presets! Semoga menjadi keluarga sakinah, mawaddah, warahmah.',
      createdAt: '2026-11-28',
    },
    {
      id: 'wish-init-2',
      name: 'Ayu Pratiwi',
      address: 'Yogyakarta',
      message:
        'Turut berbahagia atas hari spesialnya. Semoga langgeng sampai kakek nenek dan selalu dilimpahi keberkahan.',
      createdAt: '2026-11-29',
    },
    {
      id: 'wish-init-3',
      name: 'Bagus Santoso',
      address: 'Surabaya',
      message:
        'Happy wedding! Lancar terus persiapannya sampai hari H, doa terbaik untuk kalian berdua.',
      createdAt: '2026-12-01',
    },
  ] as WishEntry[],
};
