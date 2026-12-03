import {
  CalendarEvent,
  FocusStats,
  NoteItem,
  Semester,
  TaskItem,
  addDaysISO,
  formatLocalDateISO,
} from '../types/academic';

/**
 * Generator data contoh opsional yang dapat dimuat secara eksplisit oleh pengguna
 * melalui halaman Profile & Settings. Tidak menyimpan kredensial maupun password.
 */
export function createInitialSeedForUser(userId: string): {
  tasks: TaskItem[];
  events: CalendarEvent[];
  semesters: Semester[];
  notes: NoteItem[];
  focusStats: FocusStats;
} {
  const today = new Date();
  const todayISO = formatLocalDateISO(today);
  const nowISO = today.toISOString();

  const tasks: TaskItem[] = [
    {
      id: `seed-task-1`,
      userId,
      title: 'Laporan Praktikum Basis Data Lanjut — Query Optimization',
      description:
        'Bandingkan execution plan B-Tree index dan Hash index pada dataset 500 ribu baris PostgreSQL serta lampirkan analisis EXPLAIN ANALYZE.',
      course: 'Basis Data Lanjut',
      deadline: `${addDaysISO(today, 1)}T23:59`,
      priority: 'High',
      status: 'In Progress',
      attachments: [
        {
          id: 'att-seed-1',
          name: 'Panduan Praktikum EXPLAIN ANALYZE',
          url: 'https://www.postgresql.org/docs/current/using-explain.html',
        },
      ],
      createdAt: addDaysISO(today, -4) + 'T09:00:00.000Z',
      updatedAt: nowISO,
    },
    {
      id: `seed-task-2`,
      userId,
      title: 'Presentasi Arsitektur Microservices & API Gateway',
      description:
        'Siapkan 10 slide arsitektur sistem, diagram sequence autentikasi, dan demo endpoint rate-limiting bersama kelompok 3.',
      course: 'Rekayasa Perangkat Lunak',
      deadline: `${addDaysISO(today, 2)}T13:00`,
      priority: 'High',
      status: 'To Do',
      createdAt: addDaysISO(today, -3) + 'T11:30:00.000Z',
      updatedAt: nowISO,
    },
    {
      id: `seed-task-3`,
      userId,
      title: 'Latihan Soal Pemrograman Dinamis & Graph Shortest Path',
      description:
        'Selesaikan 6 soal latihan algoritma Dijkstra, Bellman-Ford, dan Knapsack DP pada platform praktikum.',
      course: 'Desain & Analisis Algoritma',
      deadline: `${addDaysISO(today, 4)}T21:00`,
      priority: 'Medium',
      status: 'To Do',
      createdAt: addDaysISO(today, -2) + 'T14:20:00.000Z',
      updatedAt: nowISO,
    },
    {
      id: `seed-task-4`,
      userId,
      title: 'Evaluasi Usability Testing Prototipe Mobile',
      description:
        'Rekap hasil System Usability Scale (SUS) dari 8 responden dan rangkum temuan perbaikan navigasi.',
      course: 'Interaksi Manusia & Komputer',
      deadline: `${addDaysISO(today, -1)}T17:00`,
      priority: 'Medium',
      status: 'Completed',
      createdAt: addDaysISO(today, -7) + 'T08:15:00.000Z',
      updatedAt: addDaysISO(today, -1) + 'T16:10:00.000Z',
    },
    {
      id: `seed-task-5`,
      userId,
      title: 'Ringkasan Paper Neural Networks & Backpropagation',
      description:
        'Tulis ulasan kritis 2 halaman mengenai teknik regularisasi Dropout dan Batch Normalization.',
      course: 'Kecerdasan Buatan',
      deadline: `${addDaysISO(today, 6)}T23:59`,
      priority: 'Low',
      status: 'In Progress',
      createdAt: addDaysISO(today, -5) + 'T10:00:00.000Z',
      updatedAt: nowISO,
    },
    {
      id: `seed-task-6`,
      userId,
      title: 'Kuis 2 Jaringan Komputer — Subnetting & Routing OSPF',
      description:
        'Review materi VLSM, tabel routing statis, dan simulasi topologi OSPF pada Packet Tracer.',
      course: 'Jaringan Komputer',
      deadline: `${addDaysISO(today, -2)}T10:00`,
      priority: 'High',
      status: 'Completed',
      createdAt: addDaysISO(today, -8) + 'T07:45:00.000Z',
      updatedAt: addDaysISO(today, -2) + 'T09:50:00.000Z',
    },
    {
      id: `seed-task-7`,
      userId,
      title: 'Revisi Bab 1 Proposal Proyek Akhir Semester',
      description:
        'Perbaiki rumusan masalah dan tambahkan referensi jurnal terbaru (2023–2026) sesuai catatan dosen pembimbing.',
      course: 'Metodologi Penelitian',
      deadline: `${addDaysISO(today, 0)}T20:00`,
      priority: 'High',
      status: 'To Do',
      createdAt: addDaysISO(today, -3) + 'T15:00:00.000Z',
      updatedAt: nowISO,
    },
  ];

  const events: CalendarEvent[] = [
    {
      id: `seed-evt-1`,
      userId,
      title: 'Basis Data Lanjut',
      category: 'class',
      date: todayISO,
      startTime: '08:00',
      endTime: '10:30',
      location: 'Gedung Labtek V · Ruang 302',
      notes: 'Membahas indexing, B+ Tree, dan query tuning.',
      createdAt: nowISO,
    },
    {
      id: `seed-evt-2`,
      userId,
      title: 'Rekayasa Perangkat Lunak',
      category: 'class',
      date: todayISO,
      startTime: '13:00',
      endTime: '15:00',
      location: 'Gedung Utama · Ruang A204',
      notes: 'Sesi review sprint & arsitektur service.',
      createdAt: nowISO,
    },
    {
      id: `seed-evt-3`,
      userId,
      title: 'Asistensi Desain & Analisis Algoritma',
      category: 'event',
      date: todayISO,
      startTime: '16:00',
      endTime: '17:30',
      location: 'Lab Komputasi 2',
      notes: 'Diskusi soal latihan Dynamic Programming.',
      createdAt: nowISO,
    },
    {
      id: `seed-evt-4`,
      userId,
      title: 'Kecerdasan Buatan',
      category: 'class',
      date: addDaysISO(today, 1),
      startTime: '09:30',
      endTime: '12:00',
      location: 'Gedung Labtek V · Ruang 201',
      notes: 'Praktikum klasifikasi dengan neural network.',
      createdAt: nowISO,
    },
    {
      id: `seed-evt-5`,
      userId,
      title: 'Seminar Riset & Inovasi Kampus',
      category: 'event',
      date: addDaysISO(today, 3),
      startTime: '10:00',
      endTime: '12:30',
      location: 'Auditorium Barat',
      notes: 'Wajib hadir untuk poin SKKM akademik.',
      createdAt: nowISO,
    },
    {
      id: `seed-evt-6`,
      userId,
      title: 'Batas Akhir Pengumpulan KRS Perubahan',
      category: 'deadline',
      date: addDaysISO(today, 5),
      startTime: '17:00',
      endTime: '17:30',
      location: 'Portal Akademik SIAKAD',
      notes: 'Pastikan SKS semester berjalan sudah tervalidasi dosen wali.',
      createdAt: nowISO,
    },
  ];

  const semesters: Semester[] = [
    {
      id: `seed-sem-1`,
      userId,
      name: 'Semester 1',
      order: 1,
      courses: [
        { id: 'c1-1', name: 'Algoritma & Pemrograman', sks: 4, gradeLetter: 'A' },
        { id: 'c1-2', name: 'Kalkulus I', sks: 3, gradeLetter: 'B+' },
        { id: 'c1-3', name: 'Logika Informatika', sks: 3, gradeLetter: 'A-' },
        { id: 'c1-4', name: 'Pengantar Sistem Digital', sks: 3, gradeLetter: 'A' },
        { id: 'c1-5', name: 'Bahasa Inggris Akademik', sks: 2, gradeLetter: 'A' },
      ],
    },
    {
      id: `seed-sem-2`,
      userId,
      name: 'Semester 2',
      order: 2,
      courses: [
        { id: 'c2-1', name: 'Struktur Data', sks: 4, gradeLetter: 'A-' },
        { id: 'c2-2', name: 'Aljabar Linear', sks: 3, gradeLetter: 'B+' },
        { id: 'c2-3', name: 'Matematika Diskrit', sks: 3, gradeLetter: 'A' },
        { id: 'c2-4', name: 'Arsitektur Komputer', sks: 3, gradeLetter: 'B+' },
        { id: 'c2-5', name: 'Komunikasi Ilmiah', sks: 2, gradeLetter: 'A' },
      ],
    },
    {
      id: `seed-sem-3`,
      userId,
      name: 'Semester 3',
      order: 3,
      courses: [
        { id: 'c3-1', name: 'Basis Data', sks: 4, gradeLetter: 'A' },
        { id: 'c3-2', name: 'Pemrograman Berorientasi Objek', sks: 4, gradeLetter: 'A' },
        { id: 'c3-3', name: 'Sistem Operasi', sks: 3, gradeLetter: 'A-' },
        { id: 'c3-4', name: 'Probabilitas & Statistika', sks: 3, gradeLetter: 'B+' },
        { id: 'c3-5', name: 'Kewirausahaan Teknologi', sks: 2, gradeLetter: 'A' },
      ],
    },
    {
      id: `seed-sem-4`,
      userId,
      name: 'Semester 4',
      order: 4,
      courses: [
        { id: 'c4-1', name: 'Jaringan Komputer', sks: 4, gradeLetter: 'A-' },
        { id: 'c4-2', name: 'Pemrograman Web Modern', sks: 4, gradeLetter: 'A' },
        { id: 'c4-3', name: 'Rekayasa Kebutuhan Sistem', sks: 3, gradeLetter: 'A' },
        { id: 'c4-4', name: 'Teori Bahasa & Otomata', sks: 3, gradeLetter: 'B+' },
        { id: 'c4-5', name: 'Etika Profesi TI', sks: 2, gradeLetter: 'A' },
      ],
    },
  ];

  const notes: NoteItem[] = [
    {
      id: `seed-note-1`,
      userId,
      title: 'Ringkasan Indexing PostgreSQL & EXPLAIN ANALYZE',
      content:
        '1. Gunakan B-Tree index untuk operasi perbandingan (=, <, >, BETWEEN, ORDER BY).\n2. Composite index mengikuti aturan leftmost prefix — letakkan kolom dengan selektivitas tinggi atau filter equality di awal.\n3. Cek "Execution Time" dan "Buffers: shared hit" saat membandingkan Sequential Scan vs Index Only Scan.\n4. Hindari over-indexing pada tabel dengan intensitas INSERT/UPDATE tinggi.',
      category: 'Basis Data Lanjut',
      isPinned: true,
      createdAt: addDaysISO(today, -3) + 'T10:15:00.000Z',
      updatedAt: addDaysISO(today, -1) + 'T14:30:00.000Z',
    },
    {
      id: `seed-note-2`,
      userId,
      title: 'Pola Desain Clean Architecture untuk Proyek RPL',
      content:
        'Pemisahan tanggung jawab menjadi 4 lapisan utama:\n- Entities: aturan bisnis inti dan validasi domain.\n- Use Cases: orkestrasi alur aplikasi.\n- Interface Adapters: controller, presenter, repository.\n- Frameworks & Drivers: database, UI, API eksternal.\n\nDependensi hanya boleh mengarah ke dalam (Dependency Rule).',
      category: 'Rekayasa Perangkat Lunak',
      createdAt: addDaysISO(today, -5) + 'T16:40:00.000Z',
      updatedAt: addDaysISO(today, -2) + 'T11:20:00.000Z',
    },
    {
      id: `seed-note-3`,
      userId,
      title: 'Checklist Persiapan Ujian Tengah Semester',
      content:
        '- Selesaikan modul latihan Dynamic Programming (Memoization vs Tabulation).\n- Uji ulang simulasi routing OSPF multi-area.\n- Rangkum 3 paper utama untuk bab tinjauan pustaka Metodologi Penelitian.\n- Jadwalkan 4 sesi Pomodoro per hari mulai pekan ini.',
      category: 'Rencana Belajar',
      createdAt: addDaysISO(today, -1) + 'T19:00:00.000Z',
      updatedAt: nowISO,
    },
    {
      id: `seed-note-4`,
      userId,
      title: 'Rumus Cepat Evaluasi Usability (SUS Score)',
      content:
        'Untuk pertanyaan bernomor ganjil (positif): skor = nilai responden - 1.\nUntuk pertanyaan bernomor genap (negatif): skor = 5 - nilai responden.\nJumlahkan seluruh 10 item lalu kalikan 2.5.\n\nBenchmark umum:\n- >= 80.3: Sangat Baik (Grade A)\n- 68 - 80.2: Di atas rata-rata\n- < 68: Perlu perbaikan alur navigasi.',
      category: 'Interaksi Manusia & Komputer',
      createdAt: addDaysISO(today, -7) + 'T13:10:00.000Z',
      updatedAt: addDaysISO(today, -4) + 'T09:45:00.000Z',
    },
  ];

  const focusStats: FocusStats = {
    userId,
    completedSessions: 6,
    totalFocusMinutes: 150,
    lastSessionDate: todayISO,
    sessions: [
      {
        id: 'seed-fs-1',
        date: todayISO,
        startedAt: `${todayISO}T09:00:00.000Z`,
        minutes: 25,
        taskTitle: 'Laporan Praktikum Basis Data Lanjut',
      },
      {
        id: 'seed-fs-2',
        date: todayISO,
        startedAt: `${todayISO}T10:30:00.000Z`,
        minutes: 25,
        taskTitle: 'Revisi Bab 1 Proposal Proyek Akhir Semester',
      },
      {
        id: 'seed-fs-3',
        date: addDaysISO(today, -1),
        startedAt: `${addDaysISO(today, -1)}T14:00:00.000Z`,
        minutes: 25,
        taskTitle: 'Presentasi Arsitektur Microservices',
      },
      {
        id: 'seed-fs-4',
        date: addDaysISO(today, -1),
        startedAt: `${addDaysISO(today, -1)}T15:00:00.000Z`,
        minutes: 25,
        taskTitle: 'Presentasi Arsitektur Microservices',
      },
      {
        id: 'seed-fs-5',
        date: addDaysISO(today, -2),
        startedAt: `${addDaysISO(today, -2)}T19:00:00.000Z`,
        minutes: 25,
        taskTitle: 'Latihan Soal Pemrograman Dinamis',
      },
      {
        id: 'seed-fs-6',
        date: addDaysISO(today, -3),
        startedAt: `${addDaysISO(today, -3)}T20:00:00.000Z`,
        minutes: 25,
      },
    ],
  };

  return { tasks, events, semesters, notes, focusStats };
}
