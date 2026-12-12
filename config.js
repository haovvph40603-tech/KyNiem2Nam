const CAKE_CONFIG = {
  startDate: "2024-12-14T00:00:00",
  introTitle: "Kỷ Niệm 2 Năm Hào – Quyên",
  cakeTitle: "Chúc Mừng 2 Năm Hào – Quyên",

  // ================== GHI ÂM GIỌNG NÓI CỦA MÀY ==================
  voiceMessage: {
    enabled: true,
    src: "./audio/voice.mp3",
    label: "🎙️ Lời nhắn thoại Hào gửi Quyên"
  },

  // ================== LỜI CHÚC TRONG THIỆP ==================
  letterHeading: "Gửi Ánh Quyên,",
  letterBody: `Alo Quyên à, vậy là hôm nay tròn 730 ngày tụi mình bên nhau rồi. Thoắt cái em cũng đã sang đó du học được 3 tháng rồi nhỉ.

Năm nay hơi khác mọi năm một chút vì tụi mình đón kỷ niệm ở xa nhau, không ở ngay cạnh để cùng thổi nến được nên anh làm chiếc bánh nhỏ này gửi qua cho em. Cảm ơn em vì suốt 2 năm qua đã luôn ở bên, quan tâm và đồng hành cùng anh.

Ở bên đó trời đang lạnh rồi, em nhớ mặc ấm, giữ gìn sức khỏe và học tập thật tốt nhé. Chúc hai đứa mình luôn bình an, thương nhau nhiều hơn và sẽ còn đón thật nhiều cái 14/12 cùng nhau về sau nữa.

Anh yêu em. Nhớ em!`,

  // ================== BÓ HOA KẾT MÀN ==================
  bouquetTitle: "Tặng Cô Gái Của Anh",
  bouquetNote: "Dù đang ở xa chưa tặng hoa tận tay cho em được, nhưng anh gửi bó hoa này kèm tất cả thương nhớ tới Ánh Quyên. Chúc em luôn rạng rỡ và bình an nhé! 💐",

  // Bỏ 30 ảnh vào thư mục images/ đặt tên từ anh1.jpg đến anh30.jpg
  photos: Array.from({ length: 30 }, (_, i) => ({
    id: i + 1,
    src: `./images/anh${i + 1}.jpg`,
    caption: `Kỷ niệm #${String(i + 1).padStart(2, "0")} — Khoảnh khắc đáng nhớ của Hào & Quyên`
  }))
};
