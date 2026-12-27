/* Все настройки сайта — здесь. Пустые поля на сайте просто не показываются. */
window.SITE = {
  phone: '',          // например '+358 40 123 4567' (звонки и WhatsApp)
  email: '',          // почта для заявок
  instagram: '',      // '@nimi' или полная ссылка
  area: 'Järvenpää · Tuusula · Vantaa · Helsinki', // взято из рекламного ролика
  formEndpoint: '',   // Formspree или свой адрес. Пусто → заявка уходит в WhatsApp, без телефона → письмом

  // Варианты массажа: карточки услуг и выбор в форме (2, 3 или 4 штуки)
  services: [
    { id: 'klassinen', title: 'Klassinen hieronta', text: 'Rentouttaa lihaksia ja lievittää jännitystä.', image: 'assets/services/klassinen.webp', position: '50% 48%',
      alt: 'Hieroja hieroo asiakkaan yläselkää avoimin kämmenin' },
    { id: 'urheilu', title: 'Urheiluhieronta', text: 'Palautumiseen ja suorituskyvyn tueksi.', image: 'assets/services/urheilu.webp', position: '50% 45%',
      alt: 'Hieroja painaa rystysillä selän lihaksia' }
  ],

  // [минуты, евро]
  prices: [[30, 40], [45, 50], [60, 60], [90, 75], [120, 105]]
};
