# CSAI · Cơ sở Trí tuệ nhân tạo

Bài giảng Cơ sở Trí tuệ nhân tạo bằng tiếng Việt cho người mới bắt đầu, bám theo [Stanford CS221 (Spring 2025)](https://stanford-cs221.github.io/spring2025/modules/).

**Đọc online:** https://padduwcs.github.io/CSAI/

| Chương | Bài |
|---|---|
| 1. Học máy | Hồi quy và phân loại tuyến tính · Đặc trưng phi tuyến, mạng nơ-ron, lan truyền ngược · Tổng quát hóa, k-means |
| 2. Tìm kiếm | Mô hình hóa, DFS/BFS, quy hoạch động · UCS, A*, structured perceptron |
| 3. Quyết định Markov | MDP và đánh giá chính sách · Value iteration, học tăng cường |
| 4. Trò chơi | Expectimax, minimax · Alpha-beta, TD learning, trò chơi đồng thời |
| 5. Thỏa mãn ràng buộc | Mô hình dựa trên biến, factor graph · Backtracking, arc consistency, beam search, local search |
| 6. Mạng xác suất | Mạng Markov, Gibbs sampling, độc lập có điều kiện · Mạng Bayes, explaining away, lập trình xác suất · Suy luận, forward-backward, particle filtering · Học tham số, Laplace smoothing, EM |
| 7. Logic | Logic mệnh đề: cú pháp, ngữ nghĩa, Tell/Ask, thỏa được, luật suy diễn · Modus ponens trên mệnh đề Horn, CNF, phân giải, logic bậc nhất, hợp nhất |

Hiện có **7 chương, 17 bài**, đủ lộ trình CS221 Spring 2025. Chương 6 đi tiếp từ CSP, giữ ví dụ theo dõi vật thể (số đo 0, 2, 2). Bài 6.1 dùng factor “gần” 2/1/0; từ bài 6.3, HMM dùng phân phối thật: ở yên 1/2, sang ô kề 1/4, ở mép phần ra ngoài dồn vào ở yên.

Các bài đi từ tình huống cụ thể đến trực giác, cơ chế, ví dụ tính tay và giới hạn của phương pháp. Toàn bộ khóa học có **30 mô phỏng** và **68 câu tự kiểm tra**. Bài 1.2 cho phép thử lan truyền ngược ở ba miền của ReLU, bài 3.2 so sánh SARSA với Q-learning trên cùng một trải nghiệm.

Chạm vào sơ đồ hoặc chọn **Phóng to** để xem chi tiết. Có thể cuộn, tăng giảm kích thước, chọn **Vừa khung** hoặc nhấn **Esc** để quay lại bài. Bảng rộng có chỉ dẫn cuộn ngang.

Trang tĩnh, không cần build: mở `index.html` bằng trình duyệt là dùng được, kể cả offline (trừ font chữ).

Trang đọc/in cả chương dùng `fetch`, cần máy chủ HTTP: chạy `python -m http.server 8000`, rồi mở `http://localhost:8000/chuong.html?c=6`. Thêm `&in=1` để dàn trang A4 và điền số trang vào mục lục.

### Nội dung CS221 của chương 6

| Bài | Module Spring 2025 |
|---|---|
| 6.1 | Markov networks: Overview; Gibbs sampling; Conditional independence; Encoding human values (khung Góc mở rộng) |
| 6.2 | Bayesian networks: Overview; Definitions; Probabilistic programming, gồm đầy đủ Markov model, HMM, factorial HMM, naive Bayes, LDA, diseases/symptoms, stochastic block model |
| 6.3 | Bayesian networks: Probabilistic inference; Forward-backward; Particle filtering |
| 6.4 | Bayesian networks: Supervised learning; Smoothing; EM algorithm (gồm decipherment) |

Chia bài theo lịch lớp; slide gộp Stanford có nội dung lặp giữa các buổi. Bài 6.2 giới thiệu mô hình HMM và dạng câu hỏi; bài 6.3 học thuật toán suy luận, bài 6.4 học tham số.

### Nội dung CS221 của chương 7

| Bài | Module Spring 2025 |
|---|---|
| 7.1 | Logic: Overview; Propositional logic syntax; Propositional logic semantics; Inference rules |
| 7.2 | Logic: Propositional modus ponens; Propositional resolution; First-order logic; First-order modus ponens; First-order resolution; Recap; Explainability and interpretability (khung Góc mở rộng) |

Chương 7 có 20 câu chọn đáp án kèm giải thích, một bài tự tìm phản ví dụ và 3 câu tự luận có lời giải. Trong Tell/Ask, câu tự nhập dùng các dữ kiện ở bước đang xem. Chọn **Về ví dụ gốc** để bỏ những câu tự nhập và trở lại đầu ví dụ.

### Tái tạo và kiểm tra số liệu

- `python -X utf8 tools/build_probability_figures.py`: tái tạo SVG/bảng và các giá trị trong vùng đánh dấu của bốn bài chương 6. Dùng phân số chính xác; ảnh Ising có seed cố định. HTML đã chứa sẵn kết quả, người đọc không cần Python.
- `node tools/check_probability.cjs`: kiểm tra phân phối, xác suất điều kiện, tính dừng của Gibbs, seed, bằng chứng cố định, chương trình sinh, forward-backward (so với liệt kê), particle filtering và EM.
- `node tools/build_logic_figures.cjs`: tái tạo hình/bảng và các giá trị trong vùng đánh dấu của hai bài chương 7, dùng chính `assets/logic.js`.
- `node tools/check_logic.cjs`: đối chiếu mọi thuật toán cú pháp của chương 7 với ngữ nghĩa (liệt kê mô hình): CNF giữ nghĩa, phân giải đúng đắn và khớp kiểm tra mô hình, modus ponens đầy đủ trên mệnh đề Horn (cả trên KB sinh ngẫu nhiên), hợp nhất.
- `node tools/check_browser.cjs` (cần Playwright và Chrome): mở 17 bài, kiểm tra mô phỏng, kết quả số của hai bài 1.2 và 3.2, KaTeX, phóng to SVG, điện thoại và bản in chương 5, 6, 7, cả khóa học. Máy chủ mặc định `http://127.0.0.1:8765/`; đổi bằng `CSAI_BASE_URL`. Ảnh/PDF kiểm tra được lưu trong thư mục tạm, không đưa vào website.
- `assets/probability.js` (chương 6) và `assets/logic.js` (chương 7) chứa phép tính thuần dùng chung cho mô phỏng, hình và kiểm tra. `assets/sim.js` dùng lại khung nút bước tiếp/lùi của các bài cũ. Gibbs đếm mỗi biến ngay sau cập nhật của chính nó; mọi mô phỏng mới dùng seed 2212025.
