# Bilgi maddeleri: kontrol listesi

Kaynak: `assets/map/painting-facts.json` (32 tablo, tr + en, tablo başına 3 madde). Her madde bir kaynakla doğrulandı; "Dayanak" kaynaktaki ilgili cümledir (bazen Fransızca/Hollandaca). Müze siteleri sık sık bot erişimini engelledi; o durumda müzenin kendi metni Google Arts & Culture ya da başka bir kopya üzerinden okundu, notta yazıyor.

Sınırlar: başlık ≤ 28, metin ≤ 110 karakter, en fazla 2 cümle; her tabloda en az bir "neye bakmalı". `npm test` bunu denetler.

Düzeltme: JSON'u değiştir, `npm test`, sonra `npm run painting-fact:sync -- --target local|remote`.

## Girl with a Pearl Earring

> Mauritshuis sitesi bot erişimine 403 verdi; müzenin Google Arts & Culture hikâyesi kullanıldı. Yeşil perde: PBS NewsHour, müzenin 2018 araştırması. Not: seed'de yıl "1665", müze "c. 1665" diyor; istersen DB'de "c. 1665" yap (ekranda "y. 1665" görünür).

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **Two strokes of white** The pearl is just two dabs of white paint: one reflects her collar, a thick one on top catches the light. | **İki fırça darbesi** İnci aslında iki beyaz dokunuş. Alttaki yakasını yansıtır, üstteki kalın leke ışığı yakalar. | [link](https://artsandculture.google.com/story/girl-with-a-pearl-earring/bgICYYizzwQHKQ?hl=en) | with only two strokes of white paint: one at the bottom to reflect the collar and a thick dab at the top. |
| 2 | hikâye | **Not a real portrait** She is a tronie, a character study: a girl from Delft dressed up as an exotic Turkish woman. | **Portre değil** Bu bir tronie, yani hayalî bir karakter. Türk kadını kılığına girmiş Delftli bir kız. | [link](https://artsandculture.google.com/story/girl-with-a-pearl-earring/bgICYYizzwQHKQ?hl=en) | is a 'tronie' - the name given to similar character studies in Vermeer's day ... a girl from Delft who has dressed up for Vermeer as an exotic, Turkish woman. |
| 3 | teknik | **A lost green curtain** The dark background was once a green curtain. Over time the green faded from view. | **Kaybolan yeşil perde** Arkadaki karanlık aslında yeşil bir perdeydi. Zamanla rengi soldu, gözden kayboldu. | [link](https://www.pbs.org/newshour/arts/hi-tech-scans-uncover-new-details-of-girl-with-a-pearl-earring-but-not-her-identity) | painted in front of a green curtain that has faded from view |

## The Starry Night

> moma.org 403; MoMA'nın kendi metni Google Arts & Culture üzerinden.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **A tree like a flame** The dark cypress rises like a flame and links earth and sky. Such trees were tied to graveyards. | **Alev gibi bir ağaç** Koyu servi alev gibi yükselir, yeri göğe bağlar. Bu ağaç eskiden mezarlıklar ve yasla anılırdı. | [link](https://artsandculture.google.com/asset/the-starry-night/bgEuwDxel93-Pg?hl=en) | Connecting earth and sky is the flamelike cypress, a tree traditionally associated with graveyards and mourning. |
| 2 | hikâye | **An invented village** The little village is made up. Its church spire recalls his home country, the Netherlands. | **Hayalî bir köy** Aşağıdaki köy hayal ürünü. Kilisenin sivri kulesi ise ressamın memleketi Hollanda'yı andırır. | [link](https://artsandculture.google.com/asset/the-starry-night/bgEuwDxel93-Pg?hl=en) | The hamlet, on the other hand, is invented, and the church spire evokes van Gogh's native land, the Netherlands. |
| 3 | önemi | **Feeling over fact** He traded true-to-life looks for restless feeling and strong color. Expressionist painters followed. | **Gerçek değil, duygu** Gördüğünü değil, hissettiğini boyadı: huzursuz bir ruh, yoğun renkler. Dışavurumcular bu yoldan yürüdü. | [link](https://artsandculture.google.com/asset/the-starry-night/bgEuwDxel93-Pg?hl=en) | Leaving behind the Impressionist doctrine of truth to nature in favor of restless feeling and intense color ... van Gogh made his work a touchstone for all subsequent Expressionist painting. |

## Mona Lisa

> Louvre kaydı Fransızca; "très probablement" (büyük ihtimalle) korundu.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **Columns at the edges** At both ends of the low wall behind her, two slim columns frame the vast landscape. | **Kenardaki sütunlar** Arkasındaki alçak duvarın iki ucuna bak: iki ince sütun, uçsuz bucaksız manzarayı çerçeveler. | [link](https://collections.louvre.fr/en/ark:/53355/cl010062370) | Aux extrémités de la balustrade, on distingue deux colonnettes qui encadrent un vaste paysage. |
| 2 | teknik | **Smoke instead of lines** Thin, oily layers with very little paint blur her outlines. Shadow melts into light with no hard edge. | **Çizgi yerine duman** İnce, yağlı katmanlar hatlarını yumuşatır. Gölge, sert bir sınır olmadan usulca ışığa karışır. | [link](https://collections.louvre.fr/en/ark:/53355/cl010062370) | imperceptibles transitions de l'ombre à la lumière, élaborées par de fines couches de glacis (des couches huileuses à peine chargées de pigment), qui estompent les contours |
| 3 | hikâye | **Bought by a king** King Francis I of France most likely bought the painting in 1518. | **Bir kralın tablosu** Fransa Kralı I. François tabloyu büyük ihtimalle 1518'de satın aldı. | [link](https://collections.louvre.fr/en/ark:/53355/cl010062370) | il fut très probablement acquis par François Ier en 1518 |

## The Kiss

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **His squares, her circles** His robe has black and white rectangles for strength. Her dress has round, colorful shapes and flowers. | **Onda kare, onda daire** Adamın giysisinde siyah beyaz dikdörtgenler var. Kadınınkinde yuvarlak, renkli desenler ve çiçekler. | [link](https://artsandculture.google.com/story/zQURmESPplFKJQ) | The man is covered by rectangular, contrasting black-and-white structures ... The ornamental shapes on the woman's dress—round, colorful patterns and floral elements—express softness and tenderness. |
| 2 | teknik | **Real gold on canvas** Klimt laid real gold leaf onto the canvas, and used silver and platinum too. | **Tuvalde gerçek altın** Klimt tuvale incecik gerçek altın varak yapıştırdı. Yanına gümüş ve platin de ekledi. | [link](https://www.belvedere.at/en/stories/why-did-gustav-klimt-use-gold) | Gustav Klimt used real gold leaf, silver, and platinum. |
| 3 | hikâye | **Sold before the show ended** First shown under the title Lovers, it was bought by Austria's education ministry while the show was still on. | **Sergi bitmeden satıldı** İlk kez Sevgililer adıyla sergilendi. Sergi daha sürerken Avusturya Eğitim Bakanlığı satın aldı. | [link](https://artsandculture.google.com/story/zQURmESPplFKJQ) | under the title Liebespaar (Lovers) ... was purchased by the Austrian Ministry of Education while the exhibition was still ongoing |

## The Scream

> Kurşun kalem notu ünlem içeriyor; alıntı.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **A note in pencil** Top left, a faint pencil line reads: Can only be painted by a madman! Research shows Munch wrote it himself. | **Kurşun kalem notu** Sol üstte silik bir yazı var: Ancak bir deli boyayabilir! Araştırmalar bunu Munch'un yazdığını gösteriyor. | [link](https://www.nasjonalmuseet.no/en/collection/object/NG.M.00939) | At the top left of the painting is a barely legible inscription in pencil ... the inscription was added by the artist himself. |
| 2 | hikâye | **A scream through nature** On a walk at sunset the sky turned blood red. Munch sensed an endless scream passing through nature. | **Doğayı saran çığlık** Gün batarken yürüyordu, gökyüzü birden kan kırmızısı oldu. Munch doğadan geçen sonsuz bir çığlık hissetti. | [link](https://www.nasjonalmuseet.no/en/collection/object/NG.M.00939) | the sun was setting -- sudden the sky turned blood red ... and I sensed an infinite scream passing through nature. |
| 3 | teknik | **Made on cardboard** Munch made this version on cardboard, with tempera paint and a grease pencil. | **Tuval değil, karton** Munch bu versiyonu kartona yaptı. Tempera boya ve yağlı kalem kullandı. | [link](https://www.nasjonalmuseet.no/en/collection/object/NG.M.00939) | Tempera and grease pencil on cardboard |

## The Birth of Venus

> Pelerini tutan kadın adlandırılmadı (Uffizi: bahar Hora'sı ya da Kharitler'den biri). TR metin Aura'yı anmıyor.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **A cloak full of flowers** On the right, a woman holds out a cloak covered in flowers, ready to dress the goddess. | **Çiçekli pelerin** Sağdaki kadın, tanrıçayı giydirmek için çiçeklerle bezeli bir pelerin uzatıyor. | [link](https://www.uffizi.it/en/artworks/birth-of-venus) | who holds out a cloak covered in flowers |
| 2 | hikâye | **Not a birth, an arrival** The scene shows her reaching land on Cyprus, blown in by the winds Zephyr and, perhaps, Aura. | **Doğum değil, varış** Sahne aslında bir varış. Rüzgârlar, deniz köpüğünden doğan tanrıçayı Kıbrıs kıyısına üfler. | [link](https://www.uffizi.it/en/artworks/birth-of-venus) | shows the goddess of love and beauty arriving on land, on the island of Cyprus ... blown there by the winds, Zephyr and, perhaps, Aura. |
| 3 | teknik | **Hair touched with gold** Her long blond hair catches the light because it was gilded, painted over with gold. | **Altın dokunuşlu saçlar** Uzun sarı saçları ışıl ışıl, çünkü üzerine altın sürülmüş. | [link](https://www.uffizi.it/en/artworks/birth-of-venus) | long, blond hair, which has reflections of light from the fact that it has been gilded |

## The Tortoise Trainer

> Pera Müzesi'nin kendi sayfası açılmadı; müzenin Google Arts & Culture kaydı. Yeşil Cami "büyük ihtimalle".

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **Music, not force** Behind his back he holds a ney flute, and a small drum hangs down. He trains the tortoises with music. | **Zorla değil, müzikle** Arkada kavuşturduğu elinde bir ney, sırtında küçük bir nakkare. Kaplumbağaları müzikle eğitiyor. | [link](https://artsandculture.google.com/asset/the-tortoise-trainer/3AFvsWCD87FIWg) | He holds a ney in one of the hands he has clasped behind; a nakkare, or a small kettledrum hangs down from his back. |
| 2 | hikâye | **The painter in costume** Osman Hamdi painted himself as a dervish, likely in an upper room of the Green Mosque in Bursa. | **Kostümlü ressam** Osman Hamdi kendini derviş kılığında resmetti. Mekân büyük ihtimalle Bursa Yeşil Cami'nin üst katı. | [link](https://artsandculture.google.com/asset/the-tortoise-trainer/3AFvsWCD87FIWg) | depicts himself in the appearance of a dervish ... in one of the upper-story chambers of Bursa's Yeşil Camii (Green Mosque). |
| 3 | önemi | **Read later as satire** After the 1908 Young Turk Revolution, people saw it as sharp satire of an empire losing its way. | **Sonradan gelen hiciv** 1908 devriminden sonra tabloda, yolunu şaşırmış bir imparatorluğa yapılmış keskin bir hiciv gördüler. | [link](https://artsandculture.google.com/story/OQWRYbVYbrP3cg) | came to be seen as a potent satire after the Young Turk Revolution of 1908 ... the empire was losing its way in the world |

## The Night Watch

> Tavuk ve isim bilgisi Rijksmuseum'un Hollandaca metninden.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **The girl with a chicken** Among the soldiers on the left, a girl in the light has a dead chicken at her waist. She was the mascot. | **Tavuklu kız** Soldaki askerlerin arasında, ışıkta duran kızın belinde ölü bir tavuk var. Bölüğün maskotu o. | [link](https://www.rijksmuseum.nl/en/collection/SK-C-5) | Tussen de soldaten links staat een meisje met een dode kip om haar middel ... She was the company mascot. |
| 2 | önemi | **A portrait that moves** Rembrandt was the first to show a group portrait actually doing something. Here the company sets off. | **Kıpırdayan bir portre** Toplu portredeki insanları bir iş yaparken ilk kez Rembrandt gösterdi. Burada bölük yola çıkıyor. | [link](https://www.rijksmuseum.nl/en/collection/SK-C-5) | Rembrandt was the first to paint figures in a group portrait actually doing something. The captain, dressed in black, is telling his lieutenant to start the company marching. |
| 3 | hikâye | **The name came later** It was not called The Night Watch at first. That name has only been used since the late 1700s. | **Sonradan gelen isim** Gece Devriyesi adı ona sonradan takıldı. Bu isim ancak 18. yüzyılın sonundan beri kullanılıyor. | [link](https://www.rijksmuseum.nl/en/collection/SK-C-5) | sinds het einde van de 18de eeuw bekend als 'De Nachtwacht' |

## Sunflowers

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | hikâye | **A welcome for a friend** Van Gogh painted these to decorate his house in Arles before his friend Paul Gauguin came to visit. | **Bir dosta hoş geldin** Van Gogh bu çiçekleri, dostu Gauguin gelmeden önce Arles'daki evini süslemek için yaptı. | [link](https://www.nationalgallery.org.uk/paintings/vincent-van-gogh-sunflowers) | Van Gogh made the paintings to decorate his house in Arles in readiness for a visit from his friend and fellow artist, Paul Gauguin |
| 2 | neye bakmalı | **Find his name** Look at the vase: on its left side he signed Vincent, in blue paint. | **İmzayı bul** Vazoya bak. Sol tarafında mavi boyayla yazılmış bir Vincent var. | [link](https://www.nationalgallery.org.uk/paintings/vincent-van-gogh-sunflowers) | above which he has signed his name 'Vincent' in the same blue, on the left of the vase. |
| 3 | teknik | **Almost all yellow** He used just one primary colour, yellow, in many shades from orange to pale greenish yellow. | **Neredeyse hep sarı** Ana renklerden yalnızca sarıyı kullandı. Turuncudan yeşilimsi sarıya, her tonu burada. | [link](https://www.nationalgallery.org.uk/paintings/vincent-van-gogh-sunflowers) | In this painting Van Gogh limited his palette to just one primary colour. |

## The Last Supper

> Smarthistory 403; aynı makalenin Lumen Learning kopyası. Kuru sıva: Cenacolo Vinciano resmî sitesi.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | hikâye | **The moment of shock** Jesus has just said one of them will betray him. Each apostle reacts in his own way. | **Şok anı** İsa az önce içlerinden birinin ona ihanet edeceğini söyledi. Her havari kendince tepki veriyor. | [link](https://courses.lumenlearning.com/suny-arthistory2/chapter/the-last-supper/) | Christ says to his apostles “One of you will betray me,” and the apostles react, each according to his own personality. |
| 2 | neye bakmalı | **A window for a halo** Look behind Jesus's head: the bright window and the arch above it work like a halo. | **Hale yerine pencere** İsa'nın başının arkasına bak. Aydınlık pencere ve üstündeki kemer bir hale gibi duruyor. | [link](https://courses.lumenlearning.com/suny-arthistory2/chapter/the-last-supper/) | The window and arching pediment even suggest a halo. |
| 3 | teknik | **Not a true fresco** Leonardo painted on dry plaster instead of wet, so he could work slowly and make changes. | **Gerçek bir fresk değil** Leonardo yaş sıva yerine kuru duvara boyadı. Böylece acele etmeden çalışıp değişiklik yapabildi. | [link](https://cenacolovinciano.org/en/museum/the-works/the-last-supper-leonardo-da-vinci-1452-1519/) | He chose a method that would enable him to paint on dry plaster and work slowly, so as to be able to make changes. |

## Liberty Leading the People

> Notre-Dame bayrağı Louvre sayfalarında yok; Smarthistory makalesinin Lumen kopyası. "Minicik" tablodan.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | hikâye | **Not 1789, but 1830** It shows three days of revolt in Paris in July 1830, against the harsh rule of King Charles X. | **1789 değil, 1830** Bu, büyük devrim değil. 1830 Temmuz'unda Parisliler üç gün boyunca X. Charles'a karşı ayaklandı. | [link](https://www.louvre.fr/en/explore/visitor-trails/the-louvre-s-masterpieces/romanticism-topicality-sensuality) | does not portray the French Revolution of 1789, but the three-day uprising of July 1830 ... from the tyrannical rule of Charles X |
| 2 | neye bakmalı | **A flag far away** Find Notre-Dame in the smoke on the right. A tiny tricolour flag flies from its tower. | **Uzaktaki bayrak** Sağdaki dumanın içinde Notre-Dame'ı bul. Kulesinde minicik bir üç renkli bayrak dalgalanıyor. | [link](https://courses.lumenlearning.com/suny-arthistory2/chapter/liberty-leading-the-people/) | Notre Dame de Paris, a symbol of the King's power but which is now triumphantly flying the tricolor. |
| 3 | önemi | **A banner for freedom** Ever since, all kinds of freedom fights have borrowed this picture. | **Özgürlüğün bayrağı** O günden beri her türden özgürlük mücadelesi bu tabloya gönderme yaptı. | [link](https://www.louvre.fr/en/explore/visitor-trails/the-louvre-s-masterpieces/romanticism-topicality-sensuality) | has been referenced in all kinds of freedom fights |

## Wanderer above the Sea of Fog

> Kunsthalle sayfası botları engelliyor. Zirkelstein ve atölye bilgisi İngilizce Wikipedia'dan (zayıf kaynak, kontrol et).

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **A real peak** The hill rising from the fog on the right is the Zirkelstein, a real peak in the Elbe Sandstone Mountains. | **Gerçek bir tepe** Sağda sisin içinden yükselen tepe Zirkelstein. Elbe Kumtaşı Dağları'nda gerçekten var. | [link](https://en.wikipedia.org/wiki/Wanderer_above_the_Sea_of_Fog) | In the background to the right stands the Zirkelstein. |
| 2 | hikâye | **Put together in the studio** Friedrich sketched these mountains outdoors, then rearranged them in his studio into one view. | **Atölyede kurulan manzara** Friedrich dağları yerinde çizdi, sonra atölyesinde parçaları yeniden dizip tek bir manzara kurdu. | [link](https://en.wikipedia.org/wiki/Wanderer_above_the_Sea_of_Fog) | sketched in the field, but (in accordance with Friedrich's usual practice) rearranged in the studio for the painting. |
| 3 | teknik | **A man with no face** We never see his face, only his back and the view in front of him. Friedrich often did this. | **Yüzü olmayan adam** Yüzünü hiç görmeyiz, yalnızca sırtını ve önündeki manzarayı. Friedrich bunu sık yapardı. | [link](https://germanhistorydocs.org/en/from-vormaerz-to-prussian-dominance-1815-1866/caspar-david-friedrich-wanderer-above-a-sea-of-fog-c-1818) | Friedrich often used the Rückenfigur, a prominently placed figure shown entirely from the back. |

## Impression, Sunrise

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **The sun came last** The bright orange sun and its reflection on the water were the last things Monet added. | **Güneş en sona kaldı** Turuncu güneşi ve sudaki yansımasını Monet en son ekledi. | [link](https://marmottan.fr/en/notice/4014) | the bright orange sun and its reflections were added at the end |
| 2 | teknik | **A view from the window** Monet painted the harbour of Le Havre from the window of his room, in just a few hours. | **Pencereden bir liman** Monet, Le Havre limanını kaldığı odanın penceresinden, birkaç saat içinde boyadı. | [link](https://marmottan.fr/en/notice/4014) | From the window of his room, the artist quickly painted a view to the southeast of the outer harbor ... Painted in just a few hours |
| 3 | önemi | **It named a movement** In 1874 a critic mocked its title. Soon the whole group was known as the Impressionists. | **Bir akıma adını verdi** 1874'te bir eleştirmen tablonun adıyla alay etti. Kısa sürede bütün gruba İzlenimciler denir oldu. | [link](https://marmottan.fr/en/notice/4014) | Leroy's article L'exposition des impressionnistes (25 April 1874) drew on Monet's title; Castagnary then used the term Impressionists with a positive meaning (paraphrase + quote). |

## Napoleon Crossing the Alps

> Kaya yazıları: Fondation Napoléon. Katır ve beş versiyon: Smarthistory/Khan makalesinin Lumen kopyası.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **Names on the rocks** Look at the rocks in front: Bonaparte is carved next to Hannibal and Charlemagne. | **Kayalardaki adlar** Öndeki kayalara bak. Bonaparte adı, Hannibal ve Şarlman'ın yanına kazınmış. | [link](https://www.napoleon.org/en/history-of-the-two-empires/images/the-first-consul-crossing-the-alps-via-the-great-saint-bernard-pass/) | '(HA)NNIBAL/KAROLUS MAGNUS/BONAPARTE' on the rocks in the foreground |
| 2 | hikâye | **Calm on a wild horse** He asked to be shown calm on a fiery horse. In truth, he crossed the pass on a mule. | **Azgın atta sakin adam** Azgın bir atın üstünde sakin görünmek istedi. Oysa geçidi bir katırın sırtında aşmıştı. | [link](https://courses.lumenlearning.com/suny-arthistory2/chapter/davids-napoleon-crossing-the-alps/) | calme sur un cheval forgueux (calm on a fiery horse) ... travelling on a narrow path on the back of a mule. |
| 3 | önemi | **One of five** The King of Spain ordered it. Napoleon had three more made, and a fifth stayed with David. | **Beş kardeşten biri** Tabloyu İspanya kralı ısmarladı. Napolyon üç tane daha yaptırdı, beşincisi David'de kaldı. | [link](https://courses.lumenlearning.com/suny-arthistory2/chapter/davids-napoleon-crossing-the-alps/) | commissioned by Charles IV, then King of Spain ... ordered three more versions to be painted ... a fifth stayed in David's studio |

## The Creation of Adam

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **An almost-touch** Look at the gap between the fingers. That is where the breath of life passes to Adam. | **Neredeyse dokunacaklar** Parmakların arasındaki boşluğa bak. Hayat nefesi Adem'e tam oradan geçiyor. | [link](https://www.museivaticani.va/content/museivaticani/en/collezioni/musei/cappella-sistina/volta/storie-centrali/creazione-di-adamo.html) | the contact between the fingers of the Creator and those of Adam, through which the breath of life is transmitted. |
| 2 | hikâye | **One of nine scenes** Pope Julius II had the chapel ceiling redone. This is one of nine Genesis stories up there. | **Dokuz sahneden biri** Papa II. Julius tavanı baştan süsletmek istedi. Bu, oradaki dokuz Yaratılış sahnesinden biri. | [link](https://www.museivaticani.va/content/museivaticani/en/collezioni/musei/cappella-sistina/volta.html) | Julius II's decision to completely renovate the decoration of the Ceiling ... Michelangelo placed nine Central stories illustrating episodes of the Genesis. |
| 3 | önemi | **Made in God's image** Adam lies like a resting athlete. His beauty echoes the idea that man was made in God's image. | **Tanrı'nın suretinde** Adem dinlenen bir atlet gibi uzanıyor. Bu güzellik, insanın Tanrı'nın suretinde yaratıldığını hatırlatıyor. | [link](https://www.museivaticani.va/content/museivaticani/en/collezioni/musei/cappella-sistina/volta/storie-centrali/creazione-di-adamo.html) | shown as a resting athlete ... created to the image and likeness of God |

## A Sunday on La Grande Jatte

> artic.edu 403; Art Institute'un kendi metni public API'den.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **A late arrival** Find the monkey on a leash. Seurat added it when he came back to the painting two years later. | **Sonradan gelen maymun** Tasmalı maymunu bul. Seurat onu, iki yıl sonra tabloya geri döndüğünde ekledi. | [link](https://www.artic.edu/artworks/27992/a-sunday-on-la-grande-jatte-1884) | Seurat returned to the work two years after its start date, amplifying the silhouettes of some figures and adding others. Some of these, like the monkey on the leash |
| 2 | teknik | **Made of tiny dots** Up close, people and trees break into dots of opposite colours placed side by side. | **Noktalardan bir dünya** Yakından bakınca insanlar ve ağaçlar, yan yana dizilmiş zıt renk noktalarına dönüşüyor. | [link](https://www.artic.edu/artworks/27992/a-sunday-on-la-grande-jatte-1884) | figures and forms dissolve into dots and dashes of complementary colors laid side by side, characteristic of Seurat's pointillist technique. |
| 3 | hikâye | **Like an ancient frieze** Seurat wanted modern life to look as grand as a frieze, the carved band on Greek temples. | **Bir Yunan frizi gibi** Seurat, modern hayatı Yunan tapınaklarındaki kabartma şeritler kadar görkemli göstermek istedi. | [link](https://www.artic.edu/artworks/27992/a-sunday-on-la-grande-jatte-1884) | every decision was essential to his aim of making a painting of modern life equivalent to a classical Greek frieze. |

## The Ambassadors

> Yaşlar yazılmadı (sayfa iki farklı yaş veriyor).

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | teknik | **A skull in disguise** The odd stretched shape at the men's feet is a skull. Look up from the lower right corner to see it. | **Gizlenmiş kafatası** Adamların ayağının dibindeki tuhaf, uzamış şekil bir kafatası. Tabloya sağ alt köşeden bakınca belirir. | [link](https://www.nationalgallery.org.uk/paintings/hans-holbein-the-younger-the-ambassadors) | the shape reveals itself to be a large skull ... can only be seen properly if you look up at the painting from the bottom right corner. |
| 2 | neye bakmalı | **Hidden in the curtain** Check the top left corner. A small crucifix is pinned to the green curtain, almost out of sight. | **Perdede gizli bir haç** Sol üst köşeye bak. Yeşil perdeye iğnelenmiş küçük bir haç, neredeyse gözden kaçıyor. | [link](https://www.nationalgallery.org.uk/paintings/hans-holbein-the-younger-the-ambassadors) | Equally hidden at the top left of the picture, pinned to the green damask curtain, is a crucifix. |
| 3 | hikâye | **Two friends in London** A French diplomat and his close friend, a bishop. The picture marks their brief time together in England. | **Londra'da iki dost** Solda Fransız bir elçi, sağda piskopos dostu. Tablo, İngiltere'deki kısa birlikteliklerinin hatırası. | [link](https://www.nationalgallery.org.uk/paintings/hans-holbein-the-younger-the-ambassadors) | Jean de Dinteville, the man on the left, is shown on his second diplomatic mission to England ... his close friend, Georges de Selve, Bishop of Lavaur. |

## Portrait of Sultan Mehmed II

> National Gallery sayfası tablonun şu an V&A'ya uzun süreli ödünç verildiğini söylüyor; müze etiketini kontrol et.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **Crowns around the arch** Three golden crowns sit on each side of the arch. They probably stand for Greece, Trebizond and Asia. | **Kemerdeki taçlar** Kemerin iki yanında üçer altın taç var. Muhtemelen Yunanistan, Trabzon ve Asya'yı simgeliyorlar. | [link](https://www.nationalgallery.org.uk/paintings/gentile-bellini-the-sultan-mehmet-ii) | he included three golden crowns on either side of the arch ... probably intended to represent Greece, Trebizond and Asia, which Mehmet ruled. |
| 2 | hikâye | **A painter sent from Venice** In 1479 the sultan asked Venice for a portrait painter. Gentile stayed in Istanbul about a year and a half. | **Venedik'ten gelen ressam** Fatih 1479'da Venedik'ten bir portre ressamı istedi. Gentile İstanbul'da bir buçuk yıl kadar kaldı. | [link](https://www.nationalgallery.org.uk/paintings/gentile-bellini-the-sultan-mehmet-ii) | in 1479 he sent a request to the Venetian authorities for a portraitist ... Gentile's stay in Istanbul lasted about a year and a half |
| 3 | teknik | **Touched up later** The painting is badly damaged. Some parts of it were repainted in the 19th century. | **Sonradan rötuşlanmış** Tablo epey hasar görmüş. Bazı yerleri 19. yüzyılda yeniden boyanmış. | [link](https://www.nationalgallery.org.uk/paintings/gentile-bellini-the-sultan-mehmet-ii) | The painting is quite badly damaged and was repainted in areas in the nineteenth century |

## The Hunters in the Snow

> KHM metni Google Arts & Culture üzerinden; tilki khm.at'tan doğrulandı.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **A poor day's catch** The hunters bring home just one fox. It hangs from the spear on the left hunter's shoulder. | **Kıt bir av** Avcılar köye tek bir tilkiyle dönüyor. Tilki, soldaki avcının omzundaki mızrakta asılı. | [link](https://artsandculture.google.com/asset/hunters-in-the-snow-winter-pieter-bruegel-the-elder/WgFmzFNNN74nUg?hl=en) | Their catch is poor: a single fox dangling from the spear the hunter on the left carries on his shoulder. |
| 2 | hikâye | **One of six seasons** It belongs to a set of six season paintings made for an Antwerp banker. One of them, Spring, is now lost. | **Altı mevsimden biri** Antwerpenli bir bankacı için yapılan altı mevsim tablosundan biri. İlkbahar'ı anlatan bugün kayıp. | [link](https://artsandculture.google.com/asset/hunters-in-the-snow-winter-pieter-bruegel-the-elder/WgFmzFNNN74nUg?hl=en) | the Antwerp banker Niclaes Jongelinck ... commissioned Bruegel to create a series of six seasonal paintings ... Spring (now lost) |
| 3 | teknik | **The colours of cold** Bruegel keeps mostly to white, blue-green and brown. Together they make you feel the cold. | **Soğuğun renkleri** Bruegel ağırlıkla beyaz, mavi-yeşil ve kahverengi kullanıyor. Bakarken soğuğu iliklerinde hissedersin. | [link](https://artsandculture.google.com/asset/hunters-in-the-snow-winter-pieter-bruegel-the-elder/WgFmzFNNN74nUg?hl=en) | white, blue-green and brown are the dominant colours. |

## Whistler's Mother

> Orsay 403; Orsay'ın metni Google Arts & Culture üzerinden.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **A picture in the picture** The framed print on the wall is View of the Thames, a nod to Whistler's own experiments with prints. | **Tablonun içinde tablo** Duvardaki çerçeveli resim bir Thames manzarası. Whistler'ın baskı denemelerine küçük bir selam. | [link](https://artsandculture.google.com/asset/portrait-of-the-artist-s-mother/2QH4InLXWX6UMQ?hl=en) | experimentation with prints, to which View of the Thames hanging on the wall is an allusion. |
| 2 | hikâye | **Named like a piece of music** Its real title is Arrangement in Grey and Black No. 1. Whistler soon gave his works only musical subtitles. | **Müzik gibi bir ad** Asıl adı Gri ve Siyah Düzenleme No. 1. Whistler sonraları resimlerine hep müzikten alt başlıklar verdi. | [link](https://artsandculture.google.com/asset/portrait-of-the-artist-s-mother/2QH4InLXWX6UMQ?hl=en) | Arrangement en gris et noir n°1, also called Portrait de la mère de l'artiste ... Whistler soon gave nothing but musical subtitles to his paintings |
| 3 | önemi | **An American star in Paris** France bought it in 1891. It is one of the most famous works by an American artist outside the US. | **Paris'teki Amerikalı** Fransız devleti tabloyu 1891'de satın aldı. ABD dışındaki en ünlü Amerikan eserlerinden biri. | [link](https://artsandculture.google.com/asset/portrait-of-the-artist-s-mother/2QH4InLXWX6UMQ?hl=en) | bought by the French state in 1891 ... one of the most famous works by an American artist outside the United States. |

## The Third of May 1808

> Prado ve Smarthistory 403; Smarthistory/Khan makalesinin Lumen kopyası. Fener: Fundación Goya en Aragón.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **One lantern, all the light** The lantern on the ground is the only light in the scene. It sits between the man in white and the soldiers. | **Tek bir fener** Yerdeki fener sahnenin tek ışığı. Beyaz gömlekli adamla askerlerin tam arasında duruyor. | [link](https://courses.lumenlearning.com/suny-arthistory2/chapter/third-of-may-1808) | The lantern that sits between him and the firing squad is the only source of light in the painting |
| 2 | hikâye | **Like a martyr** The man in white takes the place of the crucified Christ. His right hand even shows wound marks. | **Çarmıhtaki gibi** Beyaz gömlekli adam çarmıhtaki İsa'nın yerini alıyor. Sağ elinde bile İsa'nınki gibi yara izleri var. | [link](https://courses.lumenlearning.com/suny-arthistory2/chapter/third-of-may-1808) | takes the place of the Crucified Christ ... Close inspection of the victim's right hand also shows stigmata |
| 3 | önemi | **Followed by Manet, Picasso** Manet and Picasso both drew on it for their own paintings of political killings. | **Manet'ye, Picasso'ya ilham** Manet de Picasso da siyasi cinayetleri resmederken bu tablodan ilham aldı. | [link](https://courses.lumenlearning.com/suny-arthistory2/chapter/third-of-may-1808) | both Manet and Picasso used it for inspiration in their own portrayals of political murders |

## The Arnolfini Portrait

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **Who is in the mirror?** The round mirror on the back wall shows two men coming into the room. One of them raises his arm. | **Aynada kim var?** Arka duvardaki yuvarlak ayna, odaya giren iki adamı gösteriyor. Biri kolunu kaldırmış. | [link](https://www.nationalgallery.org.uk/paintings/jan-van-eyck-the-arnolfini-portrait) | On the back wall, a large convex mirror reflects two men coming into the room, one of whom also raises his arm. |
| 2 | hikâye | **Not pregnant, just fashion** She only looks pregnant. She is holding up her bulky gown in front of her, as ladies commonly did. | **Hamile değil, moda** Hamile gibi görünse de değil. Dönemin hanımları gibi kabarık eteğini önünde toplamış. | [link](https://www.nationalgallery.org.uk/paintings/jan-van-eyck-the-arnolfini-portrait) | She is not pregnant, though she might look it: she is holding up her bulky gown in front of her, as ladies commonly did. |
| 3 | teknik | **Faster than it looks** Every detail looks precise, yet Van Eyck painted it surprisingly quickly and freely. | **Göründüğünden hızlı** Her ayrıntı kusursuz görünüyor ama Van Eyck tabloyu şaşırtıcı derecede hızlı ve rahat boyamış. | [link](https://www.nationalgallery.org.uk/paintings/jan-van-eyck-the-arnolfini-portrait) | For a painting that seems so precise, it was surprisingly quickly and freely painted. |

## The School of Athens

> Platon'un Leonardo yüzü taşıdığı iddiası sayfada olmadığı için yazılmadı.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **Pointing to the sky** At the centre, Plato points upward with his book Timaeus. Aristotle stands beside him holding his Ethics. | **Parmak göğe** Ortada Platon, elinde Timaios kitabıyla yukarıyı gösteriyor. Yanındaki Aristoteles Etik'i tutuyor. | [link](https://www.museivaticani.va/content/museivaticani/en/collezioni/musei/stanze-di-raffaello/stanza-della-segnatura/scuola-di-atene.html) | In the centre Plato points upwards with a finger and holds his book Timeus in his hand, flanked by Aristotle with Ethics |
| 2 | hikâye | **Famous faces in the crowd** Heraclitus, leaning on a marble block, is Michelangelo. Raphael painted himself far right in a black beret. | **Kalabalıkta tanıdık yüzler** Mermer bloğa yaslanan Herakleitos aslında Michelangelo. En sağdaki siyah bereli adam da Raffaello'nun kendisi. | [link](https://www.museivaticani.va/content/museivaticani/en/collezioni/musei/stanze-di-raffaello/stanza-della-segnatura/scuola-di-atene.html) | Heracleitus, a portrait of Michelangelo, is leaning against a block of marble ... The personage on the extreme right with the black beret is a self-portrait of Raphael. |
| 3 | teknik | **Borrowed from St Peter's** The grand building around the thinkers is inspired by Bramante's plan to renew St Peter's basilica. | **Aziz Petrus'tan esinti** Düşünürleri saran görkemli yapı, Bramante'nin Aziz Petrus Bazilikası'nı yenileme projesinden esinleniyor. | [link](https://www.museivaticani.va/content/museivaticani/en/collezioni/musei/stanze-di-raffaello/stanza-della-segnatura/scuola-di-atene.html) | Renaissance architecture which is inspired by Bramante's project for the renewal of the early Christian basilica of St Peter |

## The Card Players

> Orsay 403. Şişe ve pipo: Fransız devlet kataloğu (Joconde, RF 1969). Çiftlik işçileri ve "beşten biri": Courtauld sergi sayfası, bütün seri için.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **Find the bottle and pipe** A bottle stands on the table, and one of the two men is smoking a pipe. Can you spot both? | **Şişeyi ve pipoyu bul** Masada bir şişe duruyor, adamlardan biri de pipo içiyor. İkisini de bulabilir misin? | [link](https://www.pop.culture.gouv.fr/notice/joconde/000PE003753) | LES JOUEURS DE CARTES ... scène (homme, jeu de cartes, divertissement, bouteille, chapeau, fumeur, pipe) ... Paris ; musée d'Orsay |
| 2 | hikâye | **Real farm workers** Workers from the farm on Cézanne's family estate sat for him, often smoking their clay pipes. | **Gerçek çiftlik işçileri** Cézanne'a ailesinin çiftliğinde çalışan işçiler poz verdi, çoğu zaman kil piposunu tüttürerek. | [link](https://courtauld.ac.uk/gallery/exhibitions/cezannes-card-players/) | the farm on his estate, the Jas de Bouffan. A number of different farm workers came to sit for him over the years, often smoking their clay pipes. |
| 3 | önemi | **One of five** Cézanne painted five closely related canvases of men playing cards, each a different size. | **Beş tablodan biri** Cézanne kâğıt oynayan adamları birbirine çok yakın beş tabloda, her birini farklı boyda resmetti. | [link](https://courtauld.ac.uk/gallery/exhibitions/cezannes-card-players/) | It resulted in five closely related canvases of different sizes showing men seated at a rustic table playing cards, including versions from ... the Musée d'Orsay. |

## The Raft of the Medusa

> Louvre "only fifteen survived" diyor; bazı kaynaklar kurtarılan 15 kişiden sonra 10 kişinin yaşadığını söylüyor, bu yüzden "kurtarıldı" yazıldı.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **Follow the bodies upward** The bodies form a pyramid. It leads your eye up to a man at the top, waving a cloth. | **Bakışın yukarı tırmanıyor** Bedenler üst üste bir piramit kurar. Gözün tepeye, bez sallayan adama kadar çıkar. | [link](https://www.louvre.fr/en/explore/visitor-trails/beyonce-and-jay-z-s-louvre-highlights/the-raft-of-the-medusa) | The pyramid of bodies draws the eye upwards to the figure waving a cloth. |
| 2 | hikâye | **150 aboard, 15 rescued** After a French shipwreck, about 150 people drifted for 13 days on a makeshift raft. Only 15 were rescued. | **150 kişiden 15'i kurtarıldı** Bir Fransız gemisi batınca 150 kadar kişi derme çatma bir salda 13 gün sürüklendi. Yalnızca 15'i kurtarıldı. | [link](https://www.louvre.fr/en/explore/visitor-trails/the-louvre-s-masterpieces/romanticism-topicality-sensuality) | One hundred and fifty people drifted for thirteen days on a makeshift raft... Only fifteen survived to tell the tale. |
| 3 | teknik | **Homework in the morgue** Géricault met survivors, built scale models and visited morgues. He finished it in 8 months. | **Morgda ödev** Géricault kazazedelerle konuştu, maketler kurdu, morglara gitti. Tabloyu 8 ayda bitirdi. | [link](https://www.louvre.fr/en/explore/visitor-trails/the-louvre-s-masterpieces/romanticism-topicality-sensuality) | the artist met with survivors, used scale models, visited morgues... The work was completed in 8 months. |

## Dance at Le Moulin de la Galette

> Orsay 403; Orsay metni Google Arts & Culture üzerinden. Güneş lekeleri ve yerinde boyama: Larousse (Georges Rivière'in anlatımı).

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **Spots of sunlight** Look for round spots of light on the dancers' straw hats. It is sun filtering through the acacia leaves. | **Yapraklardan süzülen güneş** Dansçıların hasır şapkalarındaki yuvarlak lekelere bak. Akasya yapraklarından süzülen güneş bunlar. | [link](https://www.larousse.fr/encyclopedie/oeuvre/Moulin_de_la_Galette/126778) | tamisée par le feuillage des acacias... en éclaboussant de taches rondes les canotiers des danseurs |
| 2 | hikâye | **Painted on the spot** A friend who also posed for Renoir said it was painted entirely on site, in the dance garden itself. | **Yerinde boyandı** Renoir'a modellik de yapan bir arkadaşı, tablonun baştan sona dans bahçesinde yapıldığını anlatır. | [link](https://www.larousse.fr/encyclopedie/oeuvre/Moulin_de_la_Galette/126778) | D'après le témoignage de Georges Rivière, ami et modèle occasionnel de Renoir, le tableau fut peint « entièrement sur place » |
| 3 | önemi | **Too blurry for critics** Critics of the time disliked its blurred look. Today it is a masterpiece of early Impressionism. | **Eleştirmenler bulanık buldu** Dönemin eleştirmenleri bu bulanık görüntüyü sevmedi. Bugün erken İzlenimciliğin başyapıtlarından. | [link](https://artsandculture.google.com/asset/dance-at-le-moulin-de-la-galette/rQEx7CtGiKE3yg) | The somewhat blurred impression of the scene prompted negative reactions from contemporary critics... one of the masterpieces of early Impressionism. |

## The Swing

> Wallace Collection metni Google Arts & Culture üzerinden.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **A flying slipper** Find the slipper flying off her foot. Her young lover is on the left, her elderly husband on the right. | **Uçan pabuç** Ayağından fırlayan pabucu bul. Solda genç sevgilisi, sağda yaşlı kocası var. | [link](https://www.wallacecollection.org/art/collection/collection-highlights/les-hazards-heureux-de-lescarpolette-swing/) | between her elderly husband on the right and her young lover on the left... The force of the swing causes one of her slippers to fly off |
| 2 | hikâye | **A bishop was the plan** A courtier wanted his mistress on a swing, pushed by a bishop. The first painter refused and sent Fragonard. | **Planda bir piskopos vardı** Bir saraylı, metresini bir piskoposun ittiği salıncakta görmek istedi. İlk ressam reddedip Fragonard'ı önerdi. | [link](https://artsandculture.google.com/asset/the-swing-jean-honor%C3%A9-fragonard/HgHhMSaHgUZPSQ) | to paint his young mistress on a swing, pushed by a bishop... Doyen... refused and suggested Fragonard. |
| 3 | önemi | **Copied again and again** It has become the template for countless caricatures and is ever more popular with today's designers. | **Defalarca taklit edildi** Sayısız karikatüre kalıp oldu. Bugün sanatçılar ve tasarımcılar onu giderek daha çok seviyor. | [link](https://artsandculture.google.com/asset/the-swing-jean-honor%C3%A9-fragonard/HgHhMSaHgUZPSQ) | It has been used as a template for countless caricatures and is increasingly popular with contemporary artists and designers. |

## The Gleaners

> Orsay 403; Orsay metni Google Arts & Culture üzerinden.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **A rider on the right** Spot the lone man on horseback on the right. He is probably a steward, checking that the rules are kept. | **Sağdaki atlı** Sağda tek başına duran atlıyı bul. Büyük ihtimalle bir kâhya; kurallara uyuluyor mu, ona bakıyor. | [link](https://artsandculture.google.com/asset/gleaners/GgHsT2RumWxbtw) | The man on horseback, isolated on the right, is probably a steward... he also makes sure that the gleaners respect the rules |
| 2 | hikâye | **Grain left behind** Poor women were allowed into the fields at sunset to pick up the leftover grain, one ear at a time. | **Geride kalan başaklar** Yoksul kadınlar gün batarken tarlaya girip yerde kalan başakları tek tek toplayabilirdi. | [link](https://artsandculture.google.com/asset/gleaners/GgHsT2RumWxbtw) | They were authorised to go quickly through the fields at sunset to pick up, one by one, the ears of corn |
| 3 | teknik | **Sculpted by sunset** Low evening sun lights their hands, necks and backs, giving the three women a sculptural look. | **Gün batımının heykelleri** Alçak akşam güneşi ellerini, enselerini, sırtlarını aydınlatır. Üç kadın heykel gibi durur. | [link](https://artsandculture.google.com/asset/gleaners/GgHsT2RumWxbtw) | The slanting light of the setting sun accentuates the volumes in the foreground and gives the gleaners a sculptural look. |

## The Fighting Temeraire

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **A ghost ship** Turner swapped the ship's real black and yellow paint for white and gold, so it glides like a ghost. | **Hayalet gemi** Turner geminin siyah-sarı boyasını beyaz ve altına çevirdi. Gemi bir hayalet gibi süzülür. | [link](https://www.nationalgallery.org.uk/paintings/joseph-mallord-william-turner-the-fighting-temeraire) | replaced the original black and yellow paintwork with white and gold, giving the ship a ghostly presence |
| 2 | teknik | **An imagined voyage** Turner probably never saw the old Trafalgar warship towed away to be scrapped. He rebuilt it from reports. | **Hayal edilmiş bir yolculuk** Turner, Trafalgar gazisi geminin hurdaya çekilişini büyük ihtimalle görmedi. Sahneyi haberlerden kurdu. | [link](https://www.nationalgallery.org.uk/paintings/joseph-mallord-william-turner-the-fighting-temeraire) | It is unlikely that Turner witnessed the ship being towed; instead, he imaginatively recreated the scene using contemporary reports. |
| 3 | hikâye | **His Darling** Turner turned down offers to buy it and kept it until he died in 1851. He called it his Darling. | **Gözünün bebeği** Turner gelen teklifleri geri çevirdi, tabloyu 1851'deki ölümüne dek yanında tuttu. Ona sevgilim derdi. | [link](https://www.nationalgallery.org.uk/paintings/joseph-mallord-william-turner-the-fighting-temeraire) | Despite offers to buy it, Turner kept the painting till he died in 1851... referred to it as 'his Darling'. |

## Las Meninas

> Prado, Smarthistory, Khan, Britannica açılmadı; üç madde de yalnızca Larousse'a dayanıyor. Kontrol et.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **Look in the mirror** Find the small mirror on the back wall. In it you can see the king and queen of Spain. | **Aynaya bak** Arka duvardaki küçük aynayı bul. İçinde İspanya kralı ile kraliçesi görünüyor. | [link](https://www.larousse.fr/encyclopedie/oeuvre/les_M%C3%A9nines_ou_la_Famille_de_Philippe_IV/132735) | le couple royal, dont l'image se reflète dans le miroir du fond |
| 2 | hikâye | **The painter paints himself** Velázquez painted himself at work on the royal couple, next to Princess Margarita and two maids of honour. | **Ressam kendini de çizdi** Velázquez kendini kral ile kraliçeyi resmederken çizdi. Yanında küçük prenses ve iki nedimesi var. | [link](https://www.larousse.fr/encyclopedie/oeuvre/les_M%C3%A9nines_ou_la_Famille_de_Philippe_IV/132735) | l'infante Marguerite avec deux demoiselles d'honneur... en train de peindre le couple royal |
| 3 | önemi | **From Goya to Picasso** It went on to inspire Goya and Manet directly, and above all Picasso. | **Goya'dan Picasso'ya** Goya'ya, Manet'ye ve hepsinden çok Picasso'ya doğrudan ilham verdi. | [link](https://www.larousse.fr/encyclopedie/oeuvre/les_M%C3%A9nines_ou_la_Famille_de_Philippe_IV/132735) | inspirera directement Francisco de Goya, Édouart Manet et, surtout, Pablo Picasso |

## The Sleeping Gypsy

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **The lion only sniffs** Rousseau said the lion picks up her scent but does not eat her. Find her mandolin and water jar. | **Aslan sadece kokluyor** Rousseau'ya göre aslan kadının kokusunu alır ama onu yemez. Yanındaki mandolini ve su testisini bul. | [link](https://artsandculture.google.com/asset/the-sleeping-gypsy-henri-rousseau/4gGIGzr3QW9xkw) | a mandolin player, lies with her jar beside her (a vase with drinking water)... A lion chances to pass by, picks up her scent yet does not devour her. |
| 2 | hikâye | **A toll collector's dream** Rousseau collected tolls for the city of Paris and taught himself to paint, for the most part. | **Gümrükçünün rüyası** Rousseau Paris'te gümrük memuruydu. Resmi büyük ölçüde kendi kendine öğrendi. | [link](https://artsandculture.google.com/asset/the-sleeping-gypsy-henri-rousseau/4gGIGzr3QW9xkw) | A toll collector for the city of Paris, Rousseau was largely a self-taught painter |
| 3 | önemi | **Loved by the avant-garde** His sharp colours and dreamlike images struck a chord with Picasso, Kandinsky and Frida Kahlo. | **Öncülerin gözdesi** Keskin renkleri ve masalsı görüntüleri Picasso'yu, Kandinsky'yi ve Frida Kahlo'yu etkiledi. | [link](https://artsandculture.google.com/asset/the-sleeping-gypsy-henri-rousseau/4gGIGzr3QW9xkw) | his sharp colors, fantastic imagery, and precise outlines... struck a chord with a younger generation of avant-garde painters, including Pablo Picasso, Vasily Kandinsky, and Frida Kahlo. |

## A Bar at the Folies-Bergère

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **Green boots up top** Look at the top left corner: a trapeze artist's green boots hang above the crowd. | **Köşedeki yeşil botlar** Sol üst köşeye bak: kalabalığın üstünde bir trapez sanatçısının yeşil botları sallanıyor. | [link](https://courtauld.ac.uk/highlights/a-bar-at-the-folies-bergere/) | In the top left, a trapeze artist in green boots adds to the excitement. |
| 2 | teknik | **A mirror that bends** In the mirror, the barmaid and her customer sit too far to the right. Manet ignored normal perspective. | **Kuralları esneten ayna** Aynada barmen kız ve müşterisi fazla sağda duruyor. Manet olağan perspektife hiç aldırmadı. | [link](https://courtauld.ac.uk/highlights/a-bar-at-the-folies-bergere/) | Ignoring normal perspective, Manet has shifted their reflection to the right. |
| 3 | hikâye | **Posed in the studio** It was painted entirely in Manet's studio, where a barmaid named Suzon came to pose. | **Stüdyoya gelen barmen** Tablo baştan sona Manet'nin atölyesinde yapıldı. Suzon adında bir barmen kız gelip poz verdi. | [link](https://courtauld.ac.uk/highlights/a-bar-at-the-folies-bergere/) | the final work was painted entirely in his studio, where a barmaid named Suzon came to pose. |
