import { Exam } from "@/types/exam";

export const SEED_EXAMS: Exam[] = [
  {
    id: "demo-13-types",
    code: "DEMO13",
    title: "Đề Trải Nghiệm Đầy Đủ 13 Dạng Câu Hỏi",
    subject: "Tổng hợp",
    grade: "Đa cấp độ",
    curriculum: "Chuẩn Quốc tế & Bộ GD&ĐT",
    durationMinutes: 30,
    description:
      "Bộ đề mẫu trình diễn toàn bộ 13 định dạng câu hỏi tương tác của hệ thống: từ trắc nghiệm, Đúng/Sai 4 mệnh đề, T/F/NG, điền chỗ trống, nối đôi, sắp xếp cho đến tự luận & bài nói AI.",
    createdBy: "EduExam Core Team",
    createdAt: "2026-12-01",
    isPublic: true,
    isSeeded: true,
    questions: [
      {
        id: "d13-q1",
        type: "mcq_single",
        points: 1,
        prompt:
          "Trong quá trình quang hợp ở thực vật, bào quan nào đóng vai trò chủ yếu hấp thụ năng lượng ánh sáng?",
        options: [
          { id: "a", text: "Ti thể (Mitochondria)" },
          { id: "b", text: "Lục lạp (Chloroplast)" },
          { id: "c", text: "Bộ máy Golgi" },
          { id: "d", text: "Ribosome" },
        ],
        correctOptionId: "b",
        explanation:
          "Lục lạp chứa hệ sắc tố diệp lục (chlorophyll) hấp thụ photon ánh sáng để tổng hợp chất hữu cơ.",
      },
      {
        id: "d13-q2",
        type: "mcq_multiple",
        points: 1,
        prompt:
          "Những ngôn ngữ lập trình nào sau đây được chạy trực tiếp trên trình duyệt web mà không cần biên dịch qua plugin ngoài? (Chọn tất cả đáp án đúng)",
        options: [
          { id: "a", text: "JavaScript" },
          { id: "b", text: "WebAssembly (WASM)" },
          { id: "c", text: "C# WinForms" },
          { id: "d", text: "Pascal Desktop" },
        ],
        correctOptionIds: ["a", "b"],
        explanation:
          "Trình duyệt hiện đại thực thi trực tiếp JavaScript và WebAssembly (WASM).",
      },
      {
        id: "d13-q3",
        type: "true_false",
        points: 1,
        prompt:
          "Nhận định: Phương trình hóa học cân bằng của phản ứng đốt cháy hoàn toàn khí Metan là CH₄ + 2O₂ → CO₂ + 2H₂O.",
        correctBoolean: true,
        explanation:
          "Số nguyên tử C (1), H (4) và O (4) ở hai vế đã bằng nhau hoàn toàn.",
      },
      {
        id: "d13-q4",
        type: "true_false_multi",
        points: 2,
        prompt:
          "Cho hàm số f(x) = x³ - 3x + 2. Xét tính Đúng/Sai của các mệnh đề sau (chuẩn cấu trúc THPT 2025):",
        statements: [
          { id: "s1", text: "Đạo hàm của hàm số là f'(x) = 3x² - 3.", correct: true },
          { id: "s2", text: "Hàm số đạt cực đại tại x = 1.", correct: false },
          { id: "s3", text: "Giá trị f(0) = 2.", correct: true },
          { id: "s4", text: "Hàm số đồng biến trên khoảng (-1; 1).", correct: false },
        ],
        explanation:
          "f'(x) = 3(x² - 1) = 0 tại x = ±1. Trên (-1; 1), f'(x) < 0 nên hàm nghịch biến; đạt cực đại tại x = -1 và cực tiểu tại x = 1.",
      },
      {
        id: "d13-q5",
        type: "true_false_ng",
        points: 1,
        passage:
          "Salt marshes are coastal wetlands that are flooded and drained by salt water brought in by the tides. They provide essential habitats for juvenile fish and filter pollutants from runoff water before it reaches the ocean.",
        prompt:
          "Statement: Salt marshes completely prevent hurricanes from reaching inland cities.",
        correctTfn: "NOT_GIVEN",
        explanation:
          "Đoạn văn chỉ đề cập việc lọc chất ô nhiễm và cung cấp môi trường sống cho cá con, không nhắc đến việc ngăn bão.",
      },
      {
        id: "d13-q6",
        type: "fill_blank",
        points: 1,
        prompt:
          "Thủ đô của Việt Nam là {{0}} và đơn vị tiền tệ chính thức là {{1}}.",
        blankAnswers: [
          ["Hà Nội", "Ha Noi"],
          ["Việt Nam Đồng", "VNĐ", "VND", "Đồng"],
        ],
        explanation: "Thủ đô là Hà Nội và đơn vị tiền tệ là Việt Nam Đồng (VNĐ).",
      },
      {
        id: "d13-q7",
        type: "short_answer",
        points: 1,
        prompt:
          "Viết tên nguyên tố hóa học có ký hiệu là Fe (bằng tiếng Việt hoặc tiếng Anh):",
        acceptedAnswers: ["Sắt", "Sat", "Iron"],
        explanation: "Fe (Ferrum) là ký hiệu hóa học của nguyên tố Sắt (Iron).",
      },
      {
        id: "d13-q8",
        type: "numerical",
        points: 1,
        prompt:
          "Một ô tô đi với vận tốc đều 60 km/h trong thời gian 2.5 giờ. Quãng đường ô tô đi được là bao nhiêu km?",
        correctNumber: 150,
        tolerance: 0.01,
        unit: "km",
        explanation: "s = v × t = 60 × 2.5 = 150 km.",
      },
      {
        id: "d13-q9",
        type: "cloze_dropdown",
        points: 1.5,
        prompt:
          "Artificial intelligence systems {{0}} large datasets to identify patterns, {{1}} human teachers remain essential for empathy and final pedagogical decisions.",
        clozeSlots: [
          {
            id: "c1",
            choices: ["analyze", "analyzing", "was analyzed"],
            correctChoice: "analyze",
          },
          {
            id: "c2",
            choices: ["because", "while", "unless"],
            correctChoice: "while",
          },
        ],
        explanation:
          "Chủ ngữ số nhiều 'systems' đi với động từ nguyên mẫu 'analyze'; 'while' dùng để đối chiếu hai vế tương phản.",
      },
      {
        id: "d13-q10",
        type: "matching",
        points: 2,
        prompt:
          "Nối mỗi khái niệm vật lý ở cột trái với đơn vị đo chuẩn SI ở cột phải:",
        matchingPairs: [
          { id: "m1", left: "Cường độ dòng điện", right: "Ampe (A)" },
          { id: "m2", left: "Hiệu điện thế", right: "Vôn (V)" },
          { id: "m3", left: "Công suất", right: "Oát (W)" },
          { id: "m4", left: "Tần số dao động", right: "Hertz (Hz)" },
        ],
        explanation:
          "I đo bằng A, U đo bằng V, P đo bằng W và f đo bằng Hz.",
      },
      {
        id: "d13-q11",
        type: "ordering",
        points: 1.5,
        prompt:
          "Sắp xếp quy trình dạy học & khảo thí có AI hỗ trợ theo đúng trình tự hợp lý:",
        orderingItems: [
          "1. Xác định mục tiêu & ma trận kiến thức",
          "2. AI tạo bản nháp đề thi và giáo viên hiệu đính",
          "3. Học sinh làm bài trực tuyến trên trình duyệt",
          "4. AI chấm theo rubric & giáo viên chốt điểm",
        ],
        explanation:
          "Quy trình chuẩn đi từ thiết kế mục tiêu → biên soạn → tổ chức thi → chấm điểm & phân tích.",
      },
      {
        id: "d13-q12",
        type: "essay",
        points: 2,
        prompt:
          "Trình bày quan điểm của bạn (khoảng 60–120 từ) về vai trò của AI trong lớp học hiện đại: AI có thay thế giáo viên không?",
        minWords: 35,
        rubric: [
          {
            id: "er1",
            name: "Luận điểm rõ ràng",
            description: "Nêu rõ lập trường AI hỗ trợ tăng cường năng lực chứ không thay thế thầy cô.",
            maxPoints: 1,
          },
          {
            id: "er2",
            name: "Ví dụ thực tế & Diễn đạt",
            description: "Có ví dụ cụ thể (soạn đề, chấm bài) và hành văn mạch lạc.",
            maxPoints: 1,
          },
        ],
        sampleAnswer:
          "AI đóng vai trò như trợ lý giúp thầy cô giảm tải công việc lặp lại như soạn câu hỏi, chấm trắc nghiệm và thống kê điểm yếu của lớp. Tuy nhiên, thầy cô vẫn là trung tâm truyền cảm hứng, thấu hiểu tâm lý học sinh và đưa ra quyết định sư phạm cuối cùng.",
        explanation:
          "Bài tự luận được AI chấm tự động dựa trên 2 tiêu chí trong Scoring Rubric đi kèm.",
      },
      {
        id: "d13-q13",
        type: "speaking",
        points: 2,
        prompt:
          "Describe your favorite way to study a new language. Hãy bấm Ghi âm để nói (30–60 giây) hoặc nhập phần nội dung bạn vừa nói vào ô transcript bên dưới.",
        minWords: 20,
        rubric: [
          {
            id: "sr1",
            name: "Fluency & Coherence",
            description: "Trình bày trôi chảy, liên kết ý tự nhiên.",
            maxPoints: 1,
          },
          {
            id: "sr2",
            name: "Vocabulary & Relevance",
            description: "Từ vựng phù hợp chủ đề học ngoại ngữ.",
            maxPoints: 1,
          },
        ],
        sampleAnswer:
          "My favorite way to learn English is combining short daily reading sessions with speaking practice using AI feedback tools, because immediate corrections help me build confidence quickly.",
        explanation:
          "Hệ thống lưu bản ghi âm trực tiếp trên trình duyệt và chấm theo tiêu chí IELTS Speaking.",
      },
    ],
  },
  {
    id: "ielts-mini-1",
    code: "IELTS1",
    title: "IELTS Academic Mini Practice (Reading, Writing & Speaking)",
    subject: "Tiếng Anh",
    grade: "IELTS",
    curriculum: "IELTS Academic",
    durationMinutes: 25,
    description:
      "Đề mô phỏng thi máy IELTS gồm bài đọc True/False/Not Given, Cloze Grammar, Matching Headings, viết đoạn nghị luận và câu hỏi Speaking Part 2.",
    createdBy: "Cô Hường IELTS",
    createdAt: "2026-12-03",
    isPublic: true,
    isSeeded: true,
    questions: [
      {
        id: "ie-q1",
        type: "true_false_ng",
        points: 1,
        passage:
          "Ancient icehouses were subterranean chambers designed to store winter ice well into the summer months. Builders often lined the walls with straw or sawdust to slow heat transfer, allowing wealthy households to preserve perishable food long before mechanical refrigeration.",
        prompt:
          "Statement: Straw was placed inside ancient icehouses to reduce thermal conduction.",
        correctTfn: "TRUE",
        explanation:
          "Bài viết nêu rõ 'lined the walls with straw or sawdust to slow heat transfer' (làm chậm truyền nhiệt).",
      },
      {
        id: "ie-q2",
        type: "cloze_dropdown",
        points: 2,
        prompt:
          "Researchers found that urban trees not only {{0}} ambient temperatures by up to 2°C, {{1}} also improve mental well-being for nearby residents.",
        clozeSlots: [
          {
            id: "ic1",
            choices: ["lower", "lowers", "lowered"],
            correctChoice: "lower",
          },
          {
            id: "ic2",
            choices: ["and", "but", "or"],
            correctChoice: "but",
          },
        ],
        explanation: "Cấu trúc song song 'not only + V(bare) ... but also + V(bare)'.",
      },
      {
        id: "ie-q3",
        type: "matching",
        points: 2,
        prompt: "Match each IELTS Writing criterion with its core focus:",
        matchingPairs: [
          { id: "im1", left: "Task Response", right: "Addressing all parts of the prompt" },
          { id: "im2", left: "Coherence & Cohesion", right: "Logical paragraphing & linking" },
          { id: "im3", left: "Lexical Resource", right: "Range and accuracy of vocabulary" },
          { id: "im4", left: "Grammatical Range", right: "Variety of sentence structures" },
        ],
        explanation: "4 tiêu chí chuẩn trong IELTS Writing Band Descriptors.",
      },
      {
        id: "ie-q4",
        type: "essay",
        points: 3,
        prompt:
          "Write a short paragraph (80–130 words) discussing one advantage and one drawback of online examinations compared to paper-based tests.",
        minWords: 50,
        rubric: [
          {
            id: "ier1",
            name: "Task Achievement",
            description: "Nêu đủ cả 1 ưu điểm và 1 nhược điểm.",
            maxPoints: 1.5,
          },
          {
            id: "ier2",
            name: "Coherence & Vocabulary",
            description: "Dùng từ nối hợp lý và từ vựng học thuật chính xác.",
            maxPoints: 1.5,
          },
        ],
        explanation: "Chấm theo thang điểm Task Achievement & Coherence.",
      },
      {
        id: "ie-q5",
        type: "speaking",
        points: 2,
        prompt:
          "Speaking Part 1/2: Talk about a technology tool that helps you study more effectively. Ghi âm câu trả lời hoặc nhập transcript của bạn.",
        minWords: 25,
        rubric: [
          {
            id: "isr1",
            name: "Fluency & Pronunciation",
            description: "Tốc độ nói ổn định, ngắt nghỉ tự nhiên.",
            maxPoints: 1,
          },
          {
            id: "isr2",
            name: "Idea Development",
            description: "Giải thích rõ công cụ là gì và giúp ích ra sao.",
            maxPoints: 1,
          },
        ],
        explanation: "Đánh giá theo tiêu chí IELTS Speaking.",
      },
    ],
  },
  {
    id: "math-12-thpt",
    code: "MATH12",
    title: "Đề Ôn Thi Tốt Nghiệp THPT – Toán 12 (Cấu trúc mới 2025)",
    subject: "Toán học",
    grade: "Lớp 12",
    curriculum: "Chương trình Bộ GD&ĐT",
    durationMinutes: 30,
    description:
      "Bám sát định dạng đề minh họa Bộ GD&ĐT gồm 3 phần: Trắc nghiệm 1 lựa chọn, Đúng/Sai 4 mệnh đề và Trả lời ngắn tính toán.",
    createdBy: "Tổ Toán THPT",
    createdAt: "2026-12-05",
    isPublic: true,
    isSeeded: true,
    questions: [
      {
        id: "m12-q1",
        type: "mcq_single",
        points: 1,
        prompt:
          "Nghiệm của phương trình log₂(x - 1) = 3 là:",
        options: [
          { id: "a", text: "x = 7" },
          { id: "b", text: "x = 9" },
          { id: "c", text: "x = 10" },
          { id: "d", text: "x = 8" },
        ],
        correctOptionId: "b",
        explanation: "log₂(x - 1) = 3 ⇔ x - 1 = 2³ = 8 ⇔ x = 9.",
      },
      {
        id: "m12-q2",
        type: "true_false_multi",
        points: 2,
        prompt:
          "Trong không gian Oxyz, cho điểm A(1; 2; -1) và vectơ u = (2; -1; 3). Xét các khẳng định sau:",
        statements: [
          { id: "ms1", text: "Độ dài của vectơ u là √14.", correct: true },
          { id: "ms2", text: "Tọa độ trung điểm đoạn OA là (0.5; 1; -0.5).", correct: true },
          { id: "ms3", text: "Đường thẳng đi qua A nhận u làm VTCP có phương trình tham số x = 1 + 2t, y = 2 - t, z = -1 + 3t.", correct: true },
          { id: "ms4", text: "Vectơ OA vuông góc với vectơ u.", correct: false },
        ],
        explanation:
          "Tích vô hướng OA · u = 1·2 + 2·(-1) + (-1)·3 = -3 ≠ 0 nên không vuông góc.",
      },
      {
        id: "m12-q3",
        type: "numerical",
        points: 1.5,
        prompt:
          "Tính tích phân xác định I = ∫₀² (3x² + 1) dx. Nhập kết quả dạng số:",
        correctNumber: 10,
        tolerance: 0.001,
        explanation: "Nguyên hàm là x³ + x. Thay cận từ 0 đến 2: (2³ + 2) - 0 = 10.",
      },
      {
        id: "m12-q4",
        type: "numerical",
        points: 1.5,
        prompt:
          "Một hộp có 5 bi đỏ và 3 bi xanh. Lấy ngẫu nhiên 1 viên bi. Xác suất lấy được bi đỏ là bao nhiêu? (Nhập số thập phân, ví dụ 0.625)",
        correctNumber: 0.625,
        tolerance: 0.005,
        explanation: "P = 5 / (5 + 3) = 5/8 = 0.625.",
      },
    ],
  },
  {
    id: "physics-11",
    code: "PHYS11",
    title: "Kiểm Tra Giữa Kỳ – Vật Lý 11 (Dao động điều hòa & Sóng)",
    subject: "Vật lý",
    grade: "Lớp 11",
    curriculum: "Chương trình Bộ GD&ĐT",
    durationMinutes: 25,
    description:
      "Đề kiểm tra kết hợp trắc nghiệm, nối đại lượng vật lý, điền công thức và bài toán tính bước sóng.",
    createdBy: "Cô Linh Vật Lý",
    createdAt: "2026-12-06",
    isPublic: true,
    isSeeded: true,
    questions: [
      {
        id: "p11-q1",
        type: "mcq_single",
        points: 1,
        prompt:
          "Trong dao động điều hòa x = A cos(ωt + φ), đại lượng ω được gọi là:",
        options: [
          { id: "a", text: "Pha ban đầu" },
          { id: "b", text: "Tần số góc" },
          { id: "c", text: "Biên độ dao động" },
          { id: "d", text: "Chu kỳ dao động" },
        ],
        correctOptionId: "b",
        explanation: "ω là tần số góc (rad/s), liên hệ chu kỳ qua T = 2π/ω.",
      },
      {
        id: "p11-q2",
        type: "fill_blank",
        points: 1,
        prompt:
          "Bước sóng λ là quãng đường mà sóng truyền được trong một {{0}}, được tính theo công thức λ = v · T = v / {{1}}.",
        blankAnswers: [
          ["chu kỳ", "chu kì"],
          ["f", "tần số"],
        ],
        explanation: "λ = v·T = v/f, trong đó T là chu kỳ và f là tần số.",
      },
      {
        id: "p11-q3",
        type: "numerical",
        points: 1.5,
        prompt:
          "Một sóng cơ có tần số 50 Hz truyền với tốc độ 20 m/s. Bước sóng của sóng này là bao nhiêu mét (m)?",
        correctNumber: 0.4,
        tolerance: 0.01,
        unit: "m",
        explanation: "λ = v / f = 20 / 50 = 0.4 m.",
      },
      {
        id: "p11-q4",
        type: "mcq_multiple",
        points: 1.5,
        prompt:
          "Những phát biểu nào đúng về sóng âm? (Chọn tất cả phát biểu đúng)",
        options: [
          { id: "a", text: "Sóng âm truyền được trong chất rắn, lỏng, khí." },
          { id: "b", text: "Sóng âm truyền được trong chân không." },
          { id: "c", text: "Âm nghe được ở người có tần số từ 16 Hz đến 20.000 Hz." },
          { id: "d", text: "Siêu âm có tần số nhỏ hơn 16 Hz." },
        ],
        correctOptionIds: ["a", "c"],
        explanation:
          "Sóng âm là sóng cơ nên không truyền trong chân không; âm nghe được nằm trong dải 16 Hz – 20 kHz.",
      },
    ],
  },
];
