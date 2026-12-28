(function () {
'use strict';
var belge = document;
var siteKoku = belge.querySelector('.logo').getAttribute('href');

function hepsi(secici, kok) {
  return Array.from((kok || belge).querySelectorAll(secici));
}

// "2027-02-03 11:05" biçiminde Türkiye saati
function turkiyeSaati() {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());
}

// 1 pazartesi ... 7 pazar
function haftaninGunu(tarih) {
  return new Date(tarih + 'T12:00:00Z').getUTCDay() || 7;
}
// Açılan her pencere geçmişe bir adım ekler; telefonun geri tuşu sayfadan çıkmadan pencereyi kapatır
var acikPencere = null;

function pencereAc(kapatma) {
  acikPencere = kapatma;
  history.pushState({ pencere: 1 }, '');
}
function pencereKapat() {
  if (!acikPencere) return;
  var kapatma = acikPencere;
  acikPencere = null;
  kapatma();
  if (history.state && history.state.pencere) history.back();
}
addEventListener('popstate', function () {
  if (!acikPencere) return;
  var kapatma = acikPencere;
  acikPencere = null;
  kapatma();
});
if (history.state && history.state.pencere) history.replaceState(null, '');

// Mobil menü
var menuDugmesi = belge.querySelector('.ac');
var menu = belge.querySelector('.menu');

function menuAcikMi() {
  return menu.classList.contains('acildi');
}
function menuyuKapat() {
  menu.classList.remove('acildi');
  menuDugmesi.setAttribute('aria-expanded', 'false');
  menuDugmesi.textContent = 'Menü';
}
menuDugmesi.addEventListener('click', function () {
  if (menuAcikMi()) {
    pencereKapat();
    return;
  }
  menu.classList.add('acildi');
  menuDugmesi.setAttribute('aria-expanded', 'true');
  menuDugmesi.textContent = 'Kapat';
  pencereAc(menuyuKapat);
});
belge.addEventListener('keydown', function (olay) {
  if (olay.key === 'Escape' && menuAcikMi()) {
    pencereKapat();
    menuDugmesi.focus();
  }
});
belge.addEventListener(
  'click',
  function (olay) {
    if (!menuAcikMi() || menuDugmesi.contains(olay.target)) return;
    var baglanti = olay.target.closest && olay.target.closest('.menu a');
    if (baglanti) {
      if (!olay.ctrlKey && !olay.metaKey && !olay.shiftKey) {
        olay.preventDefault();
        acikPencere = null;
        menuyuKapat();
        location.replace(baglanti.href);
      }
      return;
    }
    if (!menu.contains(olay.target)) {
      olay.preventDefault();
      pencereKapat();
    }
  },
  true,
);
matchMedia('(min-width:1161px)').addEventListener('change', function (olay) {
  if (olay.matches && menuAcikMi()) pencereKapat();
});
// Kaydırınca beliren bölümler
var belirenler = hepsi('.gel');
if ('IntersectionObserver' in window) {
  var gozcu = new IntersectionObserver(
    function (kayitlar) {
      kayitlar.forEach(function (kayit) {
        if (!kayit.isIntersecting) return;
        kayit.target.classList.add('acik');
        gozcu.unobserve(kayit.target);
      });
    },
    { threshold: 0.12 },
  );
  belirenler.forEach(function (oge) {
    gozcu.observe(oge);
  });
} else {
  belirenler.forEach(function (oge) {
    oge.classList.add('acik');
  });
}

// İletişimde büyük düğmeler ekrandayken aynı işi yapan alt çubuk görünmez
var buyukDugmeler = belge.querySelector('.ulas');
if (buyukDugmeler && 'IntersectionObserver' in window) {
  new IntersectionObserver(function (kayitlar) {
    belge.querySelector('.hizli').classList.toggle('sakla', kayitlar[kayitlar.length - 1].isIntersecting);
  }).observe(buyukDugmeler);
}

// "Şu an açığız" yazısı; günler ve tatiller ayar.json'dan gelir
function acikMiYazisi(saatler) {
  var simdi = turkiyeSaati();
  var tarih = simdi.slice(0, 10);
  var saat = simdi.slice(11, 16);
  var gun = saatler.gunler[haftaninGunu(tarih)];
  var yolYardim = ' Yol yardım hattı 7/24 açık.';
  // "01-01" her yıl, "2027-03-08T13:00" o gün öğleden sonra
  var tatil = saatler.her_yil
    .map(function (gunAy) {
      return tarih.slice(0, 5) + gunAy;
    })
    .concat(saatler.tatiller)
    .some(function (t) {
      return t.slice(0, 10) === tarih && saat >= (t.slice(11) || '00:00');
    });
  if (saatler.kapali.indexOf(tarih) > -1) return 'Bugün kapalıyız.' + yolYardim;
  if (!gun || saat < gun[0] || saat >= gun[1]) return 'Şu an kapalıyız.' + yolYardim;
  if (tatil) return 'Bugün resmî tatil. Gelmeden önce arayın.' + yolYardim;
  return 'Şu an açığız.';
}
function durumlariYaz() {
  hepsi('.durum').forEach(function (oge) {
    try {
      oge.textContent = acikMiYazisi(JSON.parse(oge.dataset.saat));
    } catch (hata) {}
  });
}
durumlariYaz();
setInterval(durumlariYaz, 60000);
// Ana sayfadaki araç: parça ya da düğme seçilince hizmet bilgisi açılır
var aracAlani = belge.querySelector('.peyzaj');
if (aracAlani) aracKur();

function aracKur() {
  var bilgi = belge.getElementById('parca-bilgi');
  var secilen = bilgi.querySelector('.secili');
  var ipucu = bilgi.querySelector('.ipucu');
  var dugmeler = hepsi('.nokta,.parcalar button');
  var parcalar = hepsi('.parca', aracAlani);
  var seciliKod = null;
  var tiklandi = false; // tıklanan seçim, fare başka parçaya gidince değişmez
  var bekleme = 0;
  var sonOge = null;
  var dokunulanKod = null;

  function sec(kod) {
    clearTimeout(bekleme);
    if (kod === seciliKod) return;
    seciliKod = kod;
    var dugme = dugmeler.find(function (d) {
      return d.dataset.parca === kod;
    });
    dugmeler.forEach(function (d) {
      d.setAttribute('aria-expanded', d.dataset.parca === kod);
    });
    parcalar.forEach(function (p) {
      p.classList.toggle('secik', p.dataset.parca === kod);
    });
    secilen.hidden = !dugme;
    ipucu.hidden = !!dugme;
    if (!dugme) {
      tiklandi = false;
      bilgi.removeAttribute('data-p');
      return;
    }
    bilgi.dataset.p = kod;
    secilen.querySelector('h3').textContent = dugme.dataset.ad;
    secilen.querySelector('p').textContent = dugme.dataset.bilgi;
    secilen.querySelector('a').href = siteKoku + 'randevu/?hizmet=' + encodeURIComponent(dugme.dataset.ad);
  }

  // Dokunmatikte tarayıcı dokunuşu yandaki parçaya kaydırabilir; parmağın değdiği asıl nokta esas alınır
  aracAlani.addEventListener(
    'pointerdown',
    function (olay) {
      var oge = olay.pointerType === 'touch' && belge.elementFromPoint(olay.clientX, olay.clientY);
      oge = oge && oge.closest('.nokta,.parca');
      dokunulanKod = oge ? oge.dataset.parca : null;
    },
    true,
  );

  dugmeler.concat(parcalar).forEach(function (oge) {
    var kod = oge.dataset.parca;
    oge.addEventListener('pointerenter', function (olay) {
      if (olay.pointerType !== 'mouse' || tiklandi) return;
      clearTimeout(bekleme);
      bekleme = setTimeout(
        function () {
          sec(kod);
        },
        seciliKod ? 180 : 60,
      );
    });
    oge.addEventListener('pointerleave', function () {
      clearTimeout(bekleme);
    });
    oge.addEventListener('click', function (olay) {
      var asilKod = (aracAlani.contains(oge) && dokunulanKod) || kod;
      dokunulanKod = null;
      sonOge = oge;
      sec(asilKod);
      tiklandi = true;
      if (matchMedia('(max-width:760px)').matches) secilen.scrollIntoView({ block: 'nearest' });
      // Klavyeyle seçildiyse odak bağlantıya geçer
      if (olay.detail === 0 && oge.focus) secilen.querySelector('a').focus();
    });
  });

  belge.addEventListener('click', function (olay) {
    if (seciliKod && !olay.target.closest('.parca,.nokta,.parcalar,.parca-bilgi')) sec(null);
  });
  belge.addEventListener('keydown', function (olay) {
    if (olay.key !== 'Escape' || !seciliKod) return;
    var odakIcerde = bilgi.contains(belge.activeElement);
    sec(null);
    if (odakIcerde && sonOge && sonOge.focus) sonOge.focus();
  });
}
// Belge görüntüleyici: yakınlaştırma, sürükleme, iki parmakla büyütme
var belgePenceresi = belge.querySelector('.bakis');
if (belgePenceresi && belgePenceresi.showModal) belgePenceresiniKur(belgePenceresi);

function belgePenceresiniKur(pencere) {
  var sahne = pencere.querySelector('.sahne');
  var resim = sahne.querySelector('img');
  var ad = pencere.querySelector('strong');
  var indir = pencere.querySelector('.indir');
  var belgeler = hepsi('.belge button');
  var sira = 0;
  var olcek = 1;
  var x = 0;
  var y = 0;
  var parmaklar = new Map();
  var suruklenen = 0;
  var ilkAralik = 0;
  var ilkOlcek = 1;

  function ciz() {
    if (olcek <= 1) x = y = 0;
    var enX = (resim.offsetWidth * olcek) / 2;
    var enY = (resim.offsetHeight * olcek) / 2;
    x = Math.max(-enX, Math.min(enX, x));
    y = Math.max(-enY, Math.min(enY, y));
    resim.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + olcek + ')';
  }
  function yakinlastir(yeniOlcek) {
    olcek = Math.max(1, Math.min(6, yeniOlcek));
    ciz();
  }
  function goster(yeniSira) {
    sira = (yeniSira + belgeler.length) % belgeler.length;
    var bilgi = belgeler[sira].dataset;
    resim.src = bilgi.buyuk;
    resim.alt = bilgi.ad;
    ad.textContent = bilgi.ad + (belgeler.length > 1 ? ' (' + (sira + 1) + '/' + belgeler.length + ')' : '');
    indir.href = bilgi.pdf;
    olcek = 1;
    ciz();
  }
  function resminUstunde(olay) {
    var k = resim.getBoundingClientRect();
    return olay.clientX >= k.left && olay.clientX <= k.right && olay.clientY >= k.top && olay.clientY <= k.bottom;
  }
  function parmakAraligi() {
    var p = Array.from(parmaklar.values());
    return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
  }

  if (belgeler.length < 2) {
    hepsi('.yon', pencere).forEach(function (ok) {
      ok.hidden = true;
    });
  }
  belgeler.forEach(function (dugme, i) {
    dugme.addEventListener('click', function () {
      goster(i);
      pencere.showModal();
      pencereAc(function () {
        pencere.close();
      });
    });
  });

  var isler = {
    arti: function () {
      yakinlastir(olcek * 1.5);
    },
    eksi: function () {
      yakinlastir(olcek / 1.5);
    },
    onceki: function () {
      goster(sira - 1);
    },
    sonraki: function () {
      goster(sira + 1);
    },
    kapat: pencereKapat,
  };
  pencere.addEventListener('click', function (olay) {
    var is = isler[olay.target.dataset.is];
    if (is) is();
  });
  pencere.addEventListener('cancel', function (olay) {
    olay.preventDefault();
    pencereKapat();
  });
  pencere.addEventListener('close', function () {
    belgeler[sira].focus();
  });
  pencere.addEventListener('keydown', function (olay) {
    if (olay.key === '+') isler.arti();
    if (olay.key === '-') isler.eksi();
    if (olcek === 1 && (olay.key === 'ArrowLeft' || olay.key === 'ArrowRight')) {
      goster(sira + (olay.key === 'ArrowRight' ? 1 : -1));
      olay.preventDefault();
      return;
    }
    var kayma = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[olay.key];
    if (!kayma) return;
    x += kayma[0];
    y += kayma[1];
    ciz();
    olay.preventDefault();
  });

  sahne.addEventListener(
    'wheel',
    function (olay) {
      olay.preventDefault();
      yakinlastir(olcek * (olay.deltaY < 0 ? 1.15 : 1 / 1.15));
    },
    { passive: false },
  );
  sahne.addEventListener('dblclick', function (olay) {
    if (resminUstunde(olay)) yakinlastir(olcek > 1 ? 1 : 2.5);
  });
  sahne.addEventListener('click', function (olay) {
    if (suruklenen < 8 && !resminUstunde(olay)) pencereKapat();
  });
  sahne.addEventListener('pointerdown', function (olay) {
    if (!parmaklar.size) suruklenen = 0;
    sahne.setPointerCapture(olay.pointerId);
    parmaklar.set(olay.pointerId, { x: olay.clientX, y: olay.clientY });
    if (parmaklar.size === 2) {
      ilkAralik = parmakAraligi();
      ilkOlcek = olcek;
    }
  });
  sahne.addEventListener('pointermove', function (olay) {
    var onceki = parmaklar.get(olay.pointerId);
    if (!onceki) return;
    var farkX = olay.clientX - onceki.x;
    var farkY = olay.clientY - onceki.y;
    suruklenen += Math.abs(farkX) + Math.abs(farkY);
    if (parmaklar.size === 1) {
      x += farkX;
      y += farkY;
    }
    parmaklar.set(olay.pointerId, { x: olay.clientX, y: olay.clientY });
    if (parmaklar.size === 2) yakinlastir((ilkOlcek * parmakAraligi()) / ilkAralik);
    else ciz();
  });
  ['pointerup', 'pointercancel'].forEach(function (tur) {
    sahne.addEventListener(tur, function (olay) {
      parmaklar.delete(olay.pointerId);
    });
  });
}
// Randevu formu
var randevuFormu = belge.querySelector('.form');
if (randevuFormu) randevuKur(randevuFormu);

// Kayıt kapalıyken (ayar.json, randevu_kayit) sunucunun yerine geçer: form verisi okunmaz, gönderilmez, saklanmaz
function ornekYanit(ayar, adres, istek) {
  var yanit = { tamam: true, jeton: 'ornek' };
  var tarih = adres.split('tarih=')[1] || '';
  if (istek && istek.method === 'POST') {
    yanit.no = 'ÖRNEK';
    yanit.mesaj = 'Bu bir örnek: bilgileriniz hiçbir yere gönderilmedi ve kaydedilmedi.';
  } else if (tarih) {
    yanit.saatler = ornekSaatler(ayar, tarih);
  }
  return new Promise(function (tamam) {
    setTimeout(function () {
      tamam(yanit);
    }, 250);
  });
}
function ornekSaatler(ayar, tarih) {
  function dakika(saat) {
    return saat.slice(0, 2) * 60 + +saat.slice(3);
  }
  function ikiHane(sayi) {
    return ('0' + sayi).slice(-2);
  }
  var gun = ayar.gunler[haftaninGunu(tarih)];
  var simdi = turkiyeSaati();
  var saatler = [];
  for (var dk = dakika(gun[0]), i = 0; dk + ayar.aralik_dk <= dakika(gun[1]); dk += ayar.aralik_dk, i++) {
    var saat = ikiHane(Math.floor(dk / 60)) + ':' + ikiHane(dk % 60);
    var dolu = (i + +tarih.slice(8)) % 4 === 1;
    saatler.push({ saat: saat, neden: tarih + ' ' + saat <= simdi ? 'Geçti' : dolu ? 'Dolu' : '' });
  }
  return saatler;
}

function randevuKur(form) {
  var ayar = JSON.parse(belge.getElementById('randevu-ayar').textContent);
  var API = '/api/randevu.php';
  var saatAlani = form.querySelector('.saatler');
  var tarihKutusu = form.elements.tarih;
  var genelHata = form.querySelector('.genel');
  var gonderDugmesi = form.querySelector('button.dugme');
  var tesekkur = belge.querySelector('.tesekkur');
  var jeton = '';
  var saatIstegi = 0;

  function sor(adres, istek) {
    if (ayar.ornek) return ornekYanit(ayar, adres, istek);
    return fetch(adres, istek).then(function (yanit) {
      return yanit.json();
    });
  }

  function hataYaz(alan, mesaj) {
    form.querySelector('[data-alan=' + alan + ']').textContent = mesaj;
    var kutu = form.elements[alan];
    if (!kutu || !kutu.setAttribute) return;
    if (mesaj) kutu.setAttribute('aria-invalid', 'true');
    else kutu.removeAttribute('aria-invalid');
  }
  // Hataları yazar, ilk hatalı alana gider; hata varsa true döner
  function hatalariGoster(hatalar) {
    var ilk = '';
    Object.keys(hatalar).forEach(function (alan) {
      hataYaz(alan, hatalar[alan]);
      if (hatalar[alan] && !ilk) ilk = alan;
    });
    if (!ilk) return false;
    var kutu = form.querySelector('[name=' + ilk + ']:not(:disabled)') || tarihKutusu;
    kutu.focus();
    kutu.scrollIntoView({ block: 'center' });
    return true;
  }

  // Tarih ve saatler
  var bugun = turkiyeSaati().slice(0, 10);
  var sonGun = new Date(bugun + 'T12:00:00Z');
  sonGun.setUTCDate(sonGun.getUTCDate() + ayar.kac_gun_ilerisi);
  tarihKutusu.min = bugun;
  tarihKutusu.max = sonGun.toISOString().slice(0, 10);

  function tarihHatasi() {
    var tarih = tarihKutusu.value;
    if (!tarih) return 'Tarih seçin.';
    if (tarih < tarihKutusu.min) return 'Geçmiş bir tarih seçilemez.';
    if (tarih > tarihKutusu.max) return 'En fazla ' + ayar.kac_gun_ilerisi + ' gün sonrası seçilebilir.';
    if (!ayar.gunler[haftaninGunu(tarih)] || ayar.kapali_tarihler.indexOf(tarih) > -1) return 'Bu gün kapalıyız. Başka bir gün seçin.';
    return '';
  }
  function saatBilgisi(mesaj) {
    var p = belge.createElement('p');
    p.textContent = mesaj;
    saatAlani.appendChild(p);
  }
  function saatDugmesi(saat) {
    var etiket = belge.createElement('label');
    var kutu = belge.createElement('input');
    var yazi = belge.createElement('span');
    kutu.type = 'radio';
    kutu.name = 'saat';
    kutu.value = saat.saat;
    kutu.disabled = !!saat.neden;
    yazi.textContent = saat.saat;
    if (saat.neden) {
      var neden = belge.createElement('small');
      neden.textContent = saat.neden;
      yazi.appendChild(neden);
    }
    etiket.appendChild(kutu);
    etiket.appendChild(yazi);
    saatAlani.appendChild(etiket);
  }
  // Saatler her zaman sunucudan gelir; geç gelen eski yanıt yok sayılır
  function saatleriYukle(hatayiKoru) {
    var no = ++saatIstegi;
    var tarih = tarihKutusu.value;
    var hata = tarihHatasi();
    saatAlani.textContent = '';
    hataYaz('tarih', tarih ? hata : '');
    if (hatayiKoru !== true) hataYaz('saat', '');
    if (hata) {
      saatBilgisi('Saatleri görmek için uygun bir tarih seçin.');
      return;
    }
    saatBilgisi('Saatler yükleniyor…');
    sor(API + '?tarih=' + tarih)
      .then(function (yanit) {
        if (no !== saatIstegi) return;
        jeton = yanit.jeton || jeton;
        saatAlani.textContent = '';
        if (!yanit.tamam) throw new Error('Saatler alınamadı');
        if (yanit.mesaj) {
          hataYaz('tarih', yanit.mesaj);
          return;
        }
        yanit.saatler.forEach(saatDugmesi);
        var hepsiDolu = yanit.saatler.every(function (saat) {
          return saat.neden;
        });
        if (hepsiDolu) saatBilgisi('Bu gün için boş saat kalmadı. Başka bir gün seçin.');
      })
      .catch(function () {
        if (no !== saatIstegi) return;
        saatAlani.textContent = '';
        saatBilgisi('Saatler yüklenemedi. Bağlantınızı kontrol edin ya da ' + ayar.telefon + ' numarasını arayın.');
      });
  }

  // Gönderme
  function gonder(degerler, ikinciDeneme) {
    genelHata.textContent = '';
    gonderDugmesi.disabled = true;
    gonderDugmesi.textContent = 'Gönderiliyor…';
    var veri = new FormData(form);
    veri.set('jeton', jeton);
    function bitti() {
      gonderDugmesi.disabled = false;
      gonderDugmesi.textContent = 'Randevu talebi gönder';
    }
    sor(API, { method: 'POST', body: veri })
      .then(function (yanit) {
        // Oturum süresi dolduysa yeni jetonla bir kez daha denenir
        if (yanit.kod === 'jeton' && !ikinciDeneme) {
          jeton = yanit.jeton;
          setTimeout(function () {
            gonder(degerler, true);
          }, 3200);
          return;
        }
        bitti();
        if (yanit.tamam) {
          ozetiGoster(degerler, yanit);
          return;
        }
        if (yanit.hatalar) {
          if (yanit.hatalar.saat) {
            hataYaz('saat', yanit.hatalar.saat);
            saatleriYukle(true);
          }
          hatalariGoster(yanit.hatalar);
        }
        genelHata.textContent = yanit.mesaj || '';
      })
      .catch(function () {
        bitti();
        genelHata.textContent = 'Talep gönderilemedi. Bağlantınızı kontrol edin ya da ' + ayar.telefon + ' numarasını arayın.';
      });
  }
  function ozetiGoster(degerler, yanit) {
    var liste = tesekkur.querySelector('dl');
    var tarih = new Intl.DateTimeFormat('tr-TR', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' });
    liste.textContent = '';
    [
      ['Talep no', String(yanit.no)],
      ['Hizmet', degerler.hizmet],
      ['Tarih', tarih.format(new Date(degerler.tarih + 'T12:00:00Z'))],
      ['Saat', degerler.saat],
      ['Ad soyad', degerler.ad],
      ['Telefon', degerler.telefon],
      ['E-posta', degerler.eposta],
      ['Araç', degerler.arac],
      ['Not', degerler.not],
    ].forEach(function (satir) {
      if (!satir[1]) return;
      var baslik = belge.createElement('dt');
      var deger = belge.createElement('dd');
      baslik.textContent = satir[0];
      deger.textContent = satir[1];
      liste.appendChild(baslik);
      liste.appendChild(deger);
    });
    tesekkur.querySelector('.durum-metni').textContent = yanit.mesaj;
    form.hidden = true;
    tesekkur.hidden = false;
    tesekkur.querySelector('h2').focus({ preventScroll: true });
    belge.getElementById('ana').scrollIntoView();
  }

  tarihKutusu.addEventListener('change', saatleriYukle);
  // Uyarı yazarken silinir; tıklama anında silinirse sayfa kayar ve tıklama boşa gider
  ['input', 'change'].forEach(function (tur) {
    form.addEventListener(tur, function (olay) {
      var alan = olay.target.name;
      if (alan && alan !== 'tarih' && form.querySelector('[data-alan=' + alan + ']')) hataYaz(alan, '');
    });
  });
  form.addEventListener('submit', function (olay) {
    olay.preventDefault();
    var degerler = {};
    new FormData(form).forEach(function (deger, alan) {
      degerler[alan] = String(deger).trim();
    });
    var telefon = (degerler.telefon || '').replace(/[^0-9]/g, '').replace(/^(90|0)/, '');
    var hataVar = hatalariGoster({
      hizmet: degerler.hizmet ? '' : 'Bir hizmet seçin.',
      tarih: tarihHatasi(),
      saat: tarihHatasi() || degerler.saat ? '' : 'Bir saat seçin.',
      ad: degerler.ad ? '' : 'Adınızı yazın.',
      telefon: /^[2-5][0-9]{9}$/.test(telefon) ? '' : 'Telefonu 05xx xxx xx xx biçiminde yazın.',
      arac: degerler.arac ? '' : 'Plaka ve modeli yazın.',
      eposta: form.elements.eposta.validity.valid ? '' : 'E-posta adresini kontrol edin.',
      kvkk: degerler.kvkk ? '' : 'Devam etmek için aydınlatma metnini okuduğunuzu işaretleyin.',
    });
    if (!hataVar) gonder(degerler, false);
  });
  belge.querySelector('.yeni').addEventListener('click', function () {
    form.reset();
    saatleriYukle();
    tesekkur.hidden = true;
    form.hidden = false;
    form.querySelector('[name=hizmet]').focus();
  });

  // Açılış: ilk jeton, adresten gelen hizmet, tarayıcının hatırladığı tarih
  sor(API)
    .then(function (yanit) {
      jeton = yanit.jeton;
    })
    .catch(function () {});
  var istenenHizmet = new URLSearchParams(location.search).get('hizmet');
  hepsi('[name=hizmet]', form).forEach(function (kutu) {
    if (kutu.value === istenenHizmet) kutu.checked = true;
  });
  if (tarihKutusu.value) saatleriYukle();
}
})();
