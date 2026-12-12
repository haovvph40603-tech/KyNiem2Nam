const CAKE_CONFIG = {
  startDate: "2024-12-14T00:00:00",
  introTitle: "Kỷ Niệm 2 Năm Hào – Quyên",
  cakeTitle: "Chúc Mừng 2 Năm Hào – Quyên",

  // ================== GHI ÂM GIỌNG NÓI CỦA MÀY ==================
  // Ghi âm trên điện thoại rồi lưu thành file voice.mp3 bỏ vào thư mục audio/
  // Nếu chưa có file ghi âm, đổi enabled thành false khung phát giọng nói sẽ tự ẩn.
  voiceMessage: {
    enabled: true,
    src: "./audio/voice.mp3",
    label: "🎙️ Lời chúc Hào gửi Quyên"
  },

  // ================== TỰ GHI LỜI CHÚC CỦA MÀY Ở ĐÂY ==================
  letterHeading: "Gửi Ánh Quyên,",
  letterBody: `[Alo ALo, À nhon em bé của anh, hôm nay là ngày thứ 730 chũng mình yêu nhau rồi, nhằng cái em đã sang sang du học được 3 tháng rùi, năm nay chúng ta có khác một chút đó là kỷ niệm yêu xa, hơi bùn một chút là khum thể cùng nhau đón ngày này cùng với nhau. nên anh làm chiếc bánh này làm kỷ niệm cho 2 đứa mình. Anh cảm ơn em vì 2 năm qua đã luôn ở bên anh, động viên anh, quan tâm anh, và đồng hành cùng anh. Chúc cho em mọi việc suôn sẻ, học hành thuận lợi, ở bên đó nhớ giữ gìn sức khỏe, trời lạnh rùi đó Em mặc ấm vào nha. Và Chúc hai đứa mình luôn bình an, thương nhau nhiều hơn và đón thật nhiều ngày 14/12 này mãi về sau nha. Anh yêu em. Nhớ Em!]`,

  // Bỏ 30 ảnh vào thư mục images/ đặt tên từ anh1.jpg đến anh30.jpg
  photos: Array.from({ length: 30 }, (_, i) => ({
    id: i + 1,
    src: `./images/anh${i + 1}.jpg`,
    caption: `Kỷ niệm #${String(i + 1).padStart(2, "0")} — Khoảnh khắc đáng nhớ của Hào & Quyên`
  }))
};
