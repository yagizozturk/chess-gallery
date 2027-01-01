# Bilgi maddeleri: kontrol listesi

Kaynak: `assets/map/painting-facts.json` (32 tablo, tr + en, tablo başına 3 madde: neye bakmalı, hikâye ya da teknik, sanat tarihindeki yeri). Her madde bir kaynakla doğrulandı; "Dayanak" kaynaktaki ilgili cümledir (bazen Fransızca). Müze siteleri sık sık bot erişimini engelledi; o durumda müzenin kendi metni Google Arts & Culture, Wayback Machine ya da başka bir kopya üzerinden okundu, notta yazıyor.

Eski uygulama için `assets/map/painting-descriptions.json` aynı maddelerden madde madde üretildi ("• Başlık: metin"), yeni bilgi içermiyor.

Sınırlar: başlık ≤ 28, metin ≤ 110 karakter, en fazla 2 cümle; her tabloda her dilde en az bir "neye bakmalı" ve bir "sanat tarihindeki yeri". `npm test` bunu denetler.

⚠️ işaretli tablolar zayıf ya da tartışmalı bulduklarım, önce onlara bak.

Düzeltme: JSON'u değiştir, `npm test`, sonra `npm run painting-fact:sync -- --target local|remote` (açıklamalar için `painting-description:sync`).

## Girl with a Pearl Earring

> ⚠️ "Yeri" maddesi etki değil, yeniden keşif hikâyesi (Vermeer Centrum Delft); Mauritshuis sitesi 403. Not: seed'de yıl "1665", müze "c. 1665" diyor; istersen DB'de "c. 1665" yap (ekranda "y. 1665" görünür).

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **Two strokes of white** The pearl is just two dabs of white paint: one reflects her collar, a thick one on top catches the light. | **İki fırça darbesi** İnci aslında iki beyaz dokunuş. Alttaki yakasını yansıtır, üstteki kalın leke ışığı yakalar. | [link](https://artsandculture.google.com/story/girl-with-a-pearl-earring/bgICYYizzwQHKQ?hl=en) | with only two strokes of white paint: one at the bottom to reflect the collar and a thick dab at the top. |
| 2 | hikâye | **Not a real portrait** She is a tronie, a character study: a girl from Delft dressed up as an exotic Turkish woman. | **Portre değil** Bu bir tronie, yani hayalî bir karakter. Türk kadını kılığına girmiş Delftli bir kız. | [link](https://artsandculture.google.com/story/girl-with-a-pearl-earring/bgICYYizzwQHKQ?hl=en) | is a 'tronie' - the name given to similar character studies in Vermeer's day ... a girl from Delft who has dressed up for Vermeer as an exotic, Turkish woman. |
| 3 | sanat tarihindeki yeri | **From bargain to icon** After his death Vermeer was nearly forgotten. In 1881 this painting sold at auction for 2 guilders 30 cents. | **Ucuza satılan şaheser** Vermeer öldükten sonra neredeyse unutuldu. 1881'de bu tablo açık artırmada 2 gulden 30 sente satıldı. | [link](https://www.vermeerdelft.nl/en/blogs/the-works-of-vermeer-from-underrated-to-priceless) | He became a footnote in art history ... The painting was sold at auction for the bargain price of 2 guilders and 30 cents. |

## The Starry Night

> moma.org 403; MoMA'nın kendi metni Google Arts & Culture üzerinden.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **A tree like a flame** The dark cypress rises like a flame and links earth and sky. Such trees were tied to graveyards. | **Alev gibi bir ağaç** Koyu servi alev gibi yükselir, yeri göğe bağlar. Bu ağaç eskiden mezarlıklar ve yasla anılırdı. | [link](https://artsandculture.google.com/asset/the-starry-night/bgEuwDxel93-Pg?hl=en) | Connecting earth and sky is the flamelike cypress, a tree traditionally associated with graveyards and mourning. |
| 2 | hikâye | **Painted from memory** It grew from memory and imagination. Even the little village below is made up. | **Hafızadan bir gece** Tablo hafızadan ve hayal gücünden doğdu. Aşağıdaki küçük köy bile hayal ürünü. | [link](https://artsandculture.google.com/asset/the-starry-night/bgEuwDxel93-Pg?hl=en) | is rooted in imagination and memory ... The hamlet, on the other hand, is invented |
| 3 | sanat tarihindeki yeri | **Feeling over fact** He traded true-to-life looks for restless feeling and strong color. Expressionist painters followed. | **Gerçek değil, duygu** Gördüğünü değil, hissettiğini boyadı: huzursuz bir ruh, yoğun renkler. Dışavurumcular bu yoldan yürüdü. | [link](https://artsandculture.google.com/asset/the-starry-night/bgEuwDxel93-Pg?hl=en) | Leaving behind the Impressionist doctrine of truth to nature in favor of restless feeling and intense color ... van Gogh made his work a touchstone for all subsequent Expressionist painting. |

## Mona Lisa

> Louvre kaydı Fransızca; dayanak Fransızca.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **A smile that invites** Leonardo wanted her smile to reveal her inner feelings. It draws you into her thoughts. | **Davet eden gülümseme** Leonardo iç dünyasını gülümsemesiyle anlatmak istedi. Bu gülümseme seni düşüncelerine çağırır. | [link](https://collections.louvre.fr/en/ark:/53355/cl010062370) | Il veut révéler les sentiments intérieurs du modèle à travers son sourire. ... Ce sourire de bienvenue l'invite dans les pensées de Monna Lisa. |
| 2 | teknik | **Smoke instead of lines** Thin, oily layers with very little paint blur her outlines. Shadow melts into light with no hard edge. | **Çizgi yerine duman** İnce, yağlı katmanlar hatlarını yumuşatır. Gölge, sert bir sınır olmadan usulca ışığa karışır. | [link](https://collections.louvre.fr/en/ark:/53355/cl010062370) | imperceptibles transitions de l'ombre à la lumière, élaborées par de fines couches de glacis (des couches huileuses à peine chargées de pigment), qui estompent les contours |
| 3 | sanat tarihindeki yeri | **A new kind of portrait** She turns toward you instead of posing stiffly. The young Raphael admired it, and over 100 copies are known. | **Yeni bir portre** Kaskatı poz vermiyor, sana doğru dönüyor. Genç Raffaello ona hayrandı, bugün 100'den fazla kopyası var. | [link](https://collections.louvre.fr/en/ark:/53355/cl010062370) | La pose de trois quarts n'est pas figée ... tel le jeune Raphaël qui l'admire lors de son séjour à Florence ... l'on en connait aujourd'hui plus d'une centaine. |

## The Kiss

> Belvedere'nin Google Arts & Culture hikâyesi. Satın alma 1908 Kunstschau'da, bu yüzden "ilk sergisinde".

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **His squares, her circles** His robe has black and white rectangles for strength. Her dress has round, colorful shapes and flowers. | **Onda kare, onda daire** Adamın giysisinde siyah beyaz dikdörtgenler var. Kadınınkinde yuvarlak, renkli desenler ve çiçekler. | [link](https://artsandculture.google.com/story/zQURmESPplFKJQ) | The man is covered by rectangular, contrasting black-and-white structures ... The ornamental shapes on the woman's dress—round, colorful patterns and floral elements—express softness and tenderness. |
| 2 | teknik | **Real gold on canvas** Klimt laid real gold leaf onto the canvas, and used silver and platinum too. | **Tuvalde gerçek altın** Klimt tuvale incecik gerçek altın varak yapıştırdı. Yanına gümüş ve platin de ekledi. | [link](https://www.belvedere.at/en/stories/why-did-gustav-klimt-use-gold) | Gustav Klimt used real gold leaf, silver, and platinum. |
| 3 | sanat tarihindeki yeri | **Peak of the Golden Phase** The key work of Klimt's Golden Phase and a fresh voice in Art Nouveau. Austria bought it at its first show. | **Altın Dönem'in zirvesi** Klimt'in Altın Dönem'inin en önemli eseri, Art Nouveau'ya yeni bir soluk. Avusturya onu ilk sergisinde aldı. | [link](https://artsandculture.google.com/story/zQURmESPplFKJQ) | the most significant work of Klimt's so-called Golden Phase ... an outstanding, innovative contribution to the European Art Nouveau ... purchased by the Austrian Ministry of Education |

## The Scream

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **A note in pencil** Top left, a faint pencil line reads: Can only be painted by a madman! Research shows Munch wrote it himself. | **Kurşun kalem notu** Sol üstte silik bir yazı var: Ancak bir deli boyayabilir! Araştırmalar bunu Munch'un yazdığını gösteriyor. | [link](https://www.nasjonalmuseet.no/en/collection/object/NG.M.00939) | At the top left of the painting is a barely legible inscription in pencil ... the inscription was added by the artist himself. |
| 2 | hikâye | **A scream through nature** On a walk at sunset the sky turned blood red. Munch sensed an endless scream passing through nature. | **Doğayı saran çığlık** Gün batarken yürüyordu, gökyüzü birden kan kırmızısı oldu. Munch doğadan geçen sonsuz bir çığlık hissetti. | [link](https://www.nasjonalmuseet.no/en/collection/object/NG.M.00939) | the sun was setting -- sudden the sky turned blood red ... and I sensed an infinite scream passing through nature. |
| 3 | sanat tarihindeki yeri | **Into Expressionism** It marks the turn from Symbolism to Expressionism. Its figure now turns up from posters to horror films. | **Dışavurumculuğa geçiş** Simgecilikten Dışavurumculuğa geçişin dönüm noktası. Figürü bugün afişten korku filmine her yerde. | [link](https://www.nasjonalmuseet.no/en/collection/object/NG.M.00939) | The work is a key turning point from the symbolism movement in art to the expressionism of the 1900s. ... appears in everything from political posters to horror films |

## The Birth of Venus

> ⚠️ En zayıf "yeri" maddesi: konu ve Yeni Platonculuk bağı. Daha güçlüsü (antik çağdan beri ilk büyük boy mitolojik çıplak) Smarthistory'de, site açılmadı.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **A pose from ancient statues** Venus covers herself modestly, a pose Botticelli borrowed from classical statues. | **Antik heykelden bir duruş** Venüs utangaçça örtünüyor. Botticelli bu duruşu antik heykellerden aldı. | [link](https://www.uffizi.it/en/artworks/birth-of-venus) | Botticelli takes his inspiration from classical statues for Venus' modest pose. |
| 2 | hikâye | **Not a birth, an arrival** The scene shows her reaching land on Cyprus, blown in by the winds Zephyr and, perhaps, Aura. | **Doğum değil, varış** Sahne aslında bir varış. Rüzgârlar, deniz köpüğünden doğan tanrıçayı Kıbrıs kıyısına üfler. | [link](https://www.uffizi.it/en/artworks/birth-of-venus) | shows the goddess of love and beauty arriving on land, on the island of Cyprus ... blown there by the winds, Zephyr and, perhaps, Aura. |
| 3 | sanat tarihindeki yeri | **Antiquity reborn** A pagan myth from Homer and Ovid, tied to the Neo-Platonic ideas popular at the Medici court. | **Antik çağ yeniden doğuyor** Konusu Homeros'a ve Ovidius'a uzanır. Medici sarayında revaçta olan Yeni Platonculukla bağlantılı. | [link](https://artsandculture.google.com/story/mwXhfHJMDsJseg?hl=en-GB) | The theme can be traced back to Homer and to Ovid's Metamorphoses. ... is undoubtedly linked with the Neo-Platonic philosophy, widely cultivated in the Medici court. |

## The Tortoise Trainer

> Pera Müzesi metni, Google Arts & Culture üzerinden. "İlk ve son Oryantalist" müzenin kendi ifadesi.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **Music, not force** Behind his back he holds a ney flute, and a small drum hangs down. He trains the tortoises with music. | **Zorla değil, müzikle** Arkada kavuşturduğu elinde bir ney, sırtında küçük bir nakkare. Kaplumbağaları müzikle eğitiyor. | [link](https://artsandculture.google.com/asset/the-tortoise-trainer/3AFvsWCD87FIWg) | He holds a ney in one of the hands he has clasped behind; a nakkare, or a small kettledrum hangs down from his back. |
| 2 | hikâye | **The painter in costume** Osman Hamdi painted himself as a dervish, likely in an upper room of the Green Mosque in Bursa. | **Kostümlü ressam** Osman Hamdi kendini derviş kılığında resmetti. Mekân büyük ihtimalle Bursa Yeşil Cami'nin üst katı. | [link](https://artsandculture.google.com/asset/the-tortoise-trainer/3AFvsWCD87FIWg) | depicts himself in the appearance of a dervish ... in one of the upper-story chambers of Bursa's Yeşil Camii (Green Mosque). |
| 3 | sanat tarihindeki yeri | **The East from within** He was the Ottoman Empire's first and last Orientalist painter, and he painted the East from within. | **Doğu'ya içeriden bakış** Osmanlı'nın ilk ve son Oryantalist ressamıydı. Doğu'yu dışarıdan değil, içeriden resmetti. | [link](https://artsandculture.google.com/asset/the-tortoise-trainer/3AFvsWCD87FIWg) | As the first and last Orientalist painter of the Ottoman Empire, Osman Hamdi Bey had the unique opportunity ... to observe the East from within. |

## The Night Watch

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **The girl with a chicken** Among the soldiers on the left, a girl in the light has a dead chicken at her waist. She was the mascot. | **Tavuklu kız** Soldaki askerlerin arasında, ışıkta duran kızın belinde ölü bir tavuk var. Bölüğün maskotu o. | [link](https://www.rijksmuseum.nl/en/collection/SK-C-5) | Tussen de soldaten links staat een meisje met een dode kip om haar middel ... She was the company mascot. |
| 2 | teknik | **Lit like a stage** Light picks out key details, like the captain's gesturing hand and the young girl behind. | **Sahne gibi ışık** Işık önemli ayrıntıları seçip aydınlatır: kaptanın el hareketi ve arkadaki küçük kız. | [link](https://www.rijksmuseum.nl/en/collection/SK-C-5) | Rembrandt used the light to focus on particular details, like the captain's gesturing hand and the young girl in the background. |
| 3 | sanat tarihindeki yeri | **A portrait that moves** Rembrandt was the first to show a group portrait actually doing something. Here the company sets off. | **Kıpırdayan bir portre** Toplu portredeki insanları bir iş yaparken ilk kez Rembrandt gösterdi. Burada bölük yola çıkıyor. | [link](https://www.rijksmuseum.nl/en/collection/SK-C-5) | Rembrandt was the first to paint figures in a group portrait actually doing something. The captain, dressed in black, is telling his lieutenant to start the company marching. |

## Sunflowers

> ⚠️ National Gallery sayfası etki iddiası taşımıyor; "yeri" maddesi motifin Van Gogh'un imzası olması. Tomurcuk sayısı: 1 + 7 + 7 = 15.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **From bud to seed** One bud, seven flowers in full bloom, seven going to seed. Raised dabs of paint copy the bristly seeds. | **Tomurcuktan tohuma** Bir tomurcuk, yedi açmış çiçek, tohuma dönen yedi çiçek. Kabarık boya noktaları tohumları taklit eder. | [link](https://www.nationalgallery.org.uk/paintings/vincent-van-gogh-sunflowers) | seven flowers are in full bloom ... the other seven have lost their petals and are turning to seed ... raised dabs of stippled paint imitate the bristling seed heads. |
| 2 | teknik | **Almost all yellow** He used just one primary colour, yellow, in many shades from orange to pale greenish yellow. | **Neredeyse hep sarı** Ana renklerden yalnızca sarıyı kullandı. Turuncudan yeşilimsi sarıya, her tonu burada. | [link](https://www.nationalgallery.org.uk/paintings/vincent-van-gogh-sunflowers) | In this painting Van Gogh limited his palette to just one primary colour. |
| 3 | sanat tarihindeki yeri | **His signature flower** The sunflower is mine, Van Gogh declared. He painted his first four versions in one week of August 1888. | **Onun çiçeği** Ayçiçeği benim, demişti Van Gogh. İlk dört versiyonu 1888 Ağustos'unda tek haftada yaptı. | [link](https://www.nationalgallery.org.uk/paintings/vincent-van-gogh-sunflowers) | 'The sunflower is mine', Van Gogh once declared ... His first four versions were done in just one week of August 1888 |

## The Last Supper

> "Yeni bir çağ açtı" müzenin (Cenacolo Vinciano) kendi cümlesi. Daha somutu (Yahuda'nın diğerleriyle aynı tarafta oturması) Smarthistory'de, açılmadı.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **A window for a halo** Look behind Jesus's head: the bright window and the arch above it work like a halo. | **Hale yerine pencere** İsa'nın başının arkasına bak. Aydınlık pencere ve üstündeki kemer bir hale gibi duruyor. | [link](https://courses.lumenlearning.com/suny-arthistory2/chapter/the-last-supper/) | The window and arching pediment even suggest a halo. |
| 2 | teknik | **Paint that would not hold** Leonardo painted on a layer of dried plaster. Soon after he finished in 1498, it began to decay. | **Tutmayan boya** Leonardo kuru sıvanın üstüne boyadı. 1498'de bitirdikten kısa süre sonra resim bozulmaya başladı. | [link](https://courses.lumenlearning.com/suny-arthistory2/chapter/the-last-supper/) | he covered the wall with a double layer of dried plaster ... Soon after the painting was completed on February 9, 1498 it began to deteriorate. |
| 3 | sanat tarihindeki yeri | **Motions of the soul** Each apostle's face and hands show his inner feelings, his motions of the soul. It opened a new era in art. | **Ruhun hareketleri** Her havarinin yüzü ve elleri iç dünyasını, ruhunun hareketlerini anlatır. Sanatta yeni bir çağ açtı. | [link](https://cenacolovinciano.org/en/museum/the-works/the-last-supper-leonardo-da-vinci-1452-1519/) | Leonardo displayed his concern to depict what he called the “motions of the soul” ... this painting opened up a new era in art history |

## Liberty Leading the People

> 2. madde Smarthistory/Khan Academy yazısının Lumen Learning kopyası. "Minicik" kaynakta değil, tabloda görünen.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **A flag far away** Find Notre-Dame in the smoke on the right. A tiny tricolour flag flies from its tower. | **Uzaktaki bayrak** Sağdaki dumanın içinde Notre-Dame'ı bul. Kulesinde minicik bir üç renkli bayrak dalgalanıyor. | [link](https://courses.lumenlearning.com/suny-arthistory2/chapter/liberty-leading-the-people/) | Notre Dame de Paris, a symbol of the King's power but which is now triumphantly flying the tricolor. |
| 2 | hikâye | **Not 1789, but 1830** It shows three days of revolt in Paris in July 1830, against the harsh rule of King Charles X. | **1789 değil, 1830** Bu, büyük devrim değil. 1830 Temmuz'unda Parisliler üç gün boyunca X. Charles'a karşı ayaklandı. | [link](https://www.louvre.fr/en/explore/visitor-trails/the-louvre-s-masterpieces/romanticism-topicality-sensuality) | does not portray the French Revolution of 1789, but the three-day uprising of July 1830 ... from the tyrannical rule of Charles X |
| 3 | sanat tarihindeki yeri | **A banner for freedom** Ever since, all kinds of freedom fights have borrowed this picture. | **Özgürlüğün bayrağı** O günden beri her türden özgürlük mücadelesi bu tabloya gönderme yaptı. | [link](https://www.louvre.fr/en/explore/visitor-trails/the-louvre-s-masterpieces/romanticism-topicality-sensuality) | has been referenced in all kinds of freedom fights |

## Wanderer above the Sea of Fog

> ⚠️ 2. madde hâlâ Wikipedia'ya dayanıyor (Hamburger Kunsthalle sayfaları bot engelli). GHDI = German History in Documents and Images (GHI Washington).

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **Seen from behind** The man turns his back to us, so we enter the view through him. Friedrich used such figures often. | **Sırtı bize dönük** Adam bize sırtını dönmüş, manzaraya onun gözünden gireriz. Friedrich bu tür figürleri sık kullanırdı. | [link](https://germanhistorydocs.org/en/from-vormaerz-to-prussian-dominance-1815-1866/caspar-david-friedrich-wanderer-above-a-sea-of-fog-c-1818) | Friedrich's frequent use of the so-called Rückenfigur—a prominently placed figure shown entirely from the back ... a conduit through which the reader or viewer enters the representation |
| 2 | hikâye | **Put together in the studio** Friedrich sketched these mountains outdoors, then rearranged them in his studio into one view. | **Atölyede kurulan manzara** Friedrich dağları yerinde çizdi, sonra atölyesinde parçaları yeniden dizip tek bir manzara kurdu. | [link](https://en.wikipedia.org/wiki/Wanderer_above_the_Sea_of_Fog) | sketched in the field, but (in accordance with Friedrich's usual practice) rearranged in the studio for the painting. |
| 3 | sanat tarihindeki yeri | **The picture of an age** Like Delacroix's Liberty Leading the People, it has come to stand for the feeling of a whole era. | **Bir çağın resmi** Delacroix'nın Halka Yol Gösteren Özgürlük'ü gibi, bütün bir çağın duygusunun simgesi oldu. | [link](https://germanhistorydocs.org/en/from-vormaerz-to-prussian-dominance-1815-1866/caspar-david-friedrich-wanderer-above-a-sea-of-fog-c-1818) | Like Eugène Delacroix's painting July 28: Liberty Leading the People (1830), Caspar David Friedrich's Wanderer above a Sea of Fog has come to represent the feeling of an entire age. |

## Impression, Sunrise

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **The sun came last** The bright orange sun and its reflection on the water were the last things Monet added. | **Güneş en sona kaldı** Turuncu güneşi ve sudaki yansımasını Monet en son ekledi. | [link](https://marmottan.fr/en/notice/4014) | the bright orange sun and its reflections were added at the end |
| 2 | teknik | **A view from the window** Monet painted the harbour of Le Havre from the window of his room, in just a few hours. | **Pencereden bir liman** Monet, Le Havre limanını kaldığı odanın penceresinden, birkaç saat içinde boyadı. | [link](https://marmottan.fr/en/notice/4014) | From the window of his room, the artist quickly painted a view to the southeast of the outer harbor ... Painted in just a few hours |
| 3 | sanat tarihindeki yeri | **It named a movement** In 1874 a critic mocked its title. Soon the whole group was known as the Impressionists. | **Bir akıma adını verdi** 1874'te bir eleştirmen tablonun adıyla alay etti. Kısa sürede bütün gruba İzlenimciler denir oldu. | [link](https://marmottan.fr/en/notice/4014) | Leroy's article L'exposition des impressionnistes (25 April 1874) drew on Monet's title; Castagnary then used the term Impressionists with a positive meaning (paraphrase + quote). |

## Napoleon Crossing the Alps

> Smarthistory yazısı (Ben Pollitt), Lumen üzerinden. İmaj konusunda yazı temkinli konuşuyor.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **Names on the rocks** Look at the rocks in front: Bonaparte is carved next to Hannibal and Charlemagne. | **Kayalardaki adlar** Öndeki kayalara bak. Bonaparte adı, Hannibal ve Şarlman'ın yanına kazınmış. | [link](https://www.napoleon.org/en/history-of-the-two-empires/images/the-first-consul-crossing-the-alps-via-the-great-saint-bernard-pass/) | '(HA)NNIBAL/KAROLUS MAGNUS/BONAPARTE' on the rocks in the foreground |
| 2 | hikâye | **Calm on a wild horse** He asked to be shown calm on a fiery horse. In truth, he crossed the pass on a mule. | **Azgın atta sakin adam** Azgın bir atın üstünde sakin görünmek istedi. Oysa geçidi bir katırın sırtında aşmıştı. | [link](https://courses.lumenlearning.com/suny-arthistory2/chapter/davids-napoleon-crossing-the-alps/) | calme sur un cheval forgueux (calm on a fiery horse) ... travelling on a narrow path on the back of a mule. |
| 3 | sanat tarihindeki yeri | **Building a hero's image** Versions hung in Madrid, Paris and Milan, shaping his public image. In 1801 David became his First Painter. | **Bir kahraman imajı** Kopyaları Madrid, Paris ve Milano'yu süsleyip Napolyon'un imajını kurdu. David 1801'de Birinci Ressamı oldu. | [link](https://courses.lumenlearning.com/suny-arthistory2/chapter/davids-napoleon-crossing-the-alps/) | one was hung in Madrid, two in Paris, and one in Milan ... In 1801 David was awarded the position of Premier Peintre ... help secure Napoleon's public image. |

## The Creation of Adam

> 2-3. maddeler tavanın tamamı hakkındaki Smarthistory yazısından (Utah Valley University açık ders kitabı).

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **An almost-touch** Look at the gap between the fingers. That is where the breath of life passes to Adam. | **Neredeyse dokunacaklar** Parmakların arasındaki boşluğa bak. Hayat nefesi Adem'e tam oradan geçiyor. | [link](https://www.museivaticani.va/content/museivaticani/en/collezioni/musei/cappella-sistina/volta/storie-centrali/creazione-di-adamo.html) | the contact between the fingers of the Creator and those of Adam, through which the breath of life is transmitted. |
| 2 | teknik | **Fewer, bigger figures** After a year's break, Michelangelo cut scenes like this one down to a few huge figures, clear from the floor. | **Az figür, dev boyut** Bir yıllık aradan sonra Michelangelo sahneleri birkaç dev figüre indirdi. Aşağıdan bile kolayca okunuyorlar. | [link](https://uen.pressbooks.pub/arth2720/chapter/ceiling-of-the-sistine-chapel/) | In 1510, Michelangelo took a yearlong break ... like The Creation of Adam, where the narratives have been pared down to only the essential figures depicted on a monumental scale |
| 3 | sanat tarihindeki yeri | **A school for painters** The ceiling became an academy for young painters. The Mannerists closely modelled their work on his. | **Ressamların okulu** Tavan genç ressamlar için adeta bir akademi oldu. Maniyeristler eserlerini onunkine göre biçimlendirdi. | [link](https://uen.pressbooks.pub/arth2720/chapter/ceiling-of-the-sistine-chapel/) | It turned into a veritable academy for young painters ... typical of the Mannerists who closely modelled their work on his. |

## A Sunday on La Grande Jatte

> Met Heilbrunn yazısı Wayback Machine kopyasından (canlı sayfa 429). Met "virtual manifesto" diyor.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **A late arrival** Find the monkey on a leash. Seurat added it when he came back to the painting two years later. | **Sonradan gelen maymun** Tasmalı maymunu bul. Seurat onu, iki yıl sonra tabloya geri döndüğünde ekledi. | [link](https://www.artic.edu/artworks/27992/a-sunday-on-la-grande-jatte-1884) | Seurat returned to the work two years after its start date, amplifying the silhouettes of some figures and adding others. Some of these, like the monkey on the leash |
| 2 | teknik | **Made of tiny dots** Up close, people and trees break into dots of opposite colours placed side by side. | **Noktalardan bir dünya** Yakından bakınca insanlar ve ağaçlar, yan yana dizilmiş zıt renk noktalarına dönüşüyor. | [link](https://www.artic.edu/artworks/27992/a-sunday-on-la-grande-jatte-1884) | figures and forms dissolve into dots and dashes of complementary colors laid side by side, characteristic of Seurat's pointillist technique. |
| 3 | sanat tarihindeki yeri | **Manifesto of a new style** It debuted at the last Impressionist show in 1886 as a manifesto for a new style: Neo-Impressionism. | **Yeni bir akımın bildirisi** 1886'daki son İzlenimci sergide görücüye çıktı ve yeni bir akımın, Yeni İzlenimciliğin bildirisi oldu. | [link](https://www.metmuseum.org/toah/hd/seni/hd_seni.htm) | at the eighth and last Impressionist exhibition in Paris in 1886. Seurat debuted his masterpiece A Sunday on La Grande Jatte ... a virtual manifesto for the Neo-Impressionist technique. |

## The Ambassadors

> ⚠️ "Yeri" maddesi yumuşak. Alternatif (aynı yazı): bu tür Türk halısına, Holbein çok resmettiği için "Holbein halısı" denir.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **A skull in disguise** The odd stretched shape at the men's feet is a skull. Look up from the lower right corner to see it. | **Gizlenmiş kafatası** Adamların ayağının dibindeki tuhaf, uzamış şekil bir kafatası. Tabloya sağ alt köşeden bakınca belirir. | [link](https://www.nationalgallery.org.uk/paintings/hans-holbein-the-younger-the-ambassadors) | the shape reveals itself to be a large skull ... can only be seen properly if you look up at the painting from the bottom right corner. |
| 2 | hikâye | **Notes of discord** A lute with a broken string, a missing flute, a Lutheran hymn book: hints of Europe's religious turmoil. | **Uyumsuz notalar** Teli kopuk bir lavta, eksik bir flüt, Luther'in ilahi kitabı. Hepsi Avrupa'yı saran dini kargaşaya işaret. | [link](https://www.nationalgallery.org.uk/paintings/hans-holbein-the-younger-the-ambassadors) | one of the strings is broken ... one is missing ... a Lutheran hymn book ... a visual essay on the religious and political turmoil of mid-sixteenth-century Europe |
| 3 | sanat tarihindeki yeri | **Still being quoted** Art, TV, film and social media keep parodying it, and the hidden skull still inspires artists. | **Hâlâ taklit ediliyor** Sanatta, dizilerde, filmlerde, sosyal medyada hâlâ taklit ediliyor. Gizli kafatası sanatçılara ilham veriyor. | [link](https://uen.pressbooks.pub/arth2720/chapter/the-carpet-and-the-globe-holbeins-the-ambassadors-reframed/) | a favored portrait to parody, mimic, or cite in art, TV, film, and social media ... The anamorphic skull ... continues to ... inspire artists. |

## Portrait of Sultan Mehmed II

> ⚠️ En zayıf "yeri" maddesi: kaynak Katar Müzeleri'nin kendi kopyası hakkındaki yazı. "Fatih'in kanonik imgesi oldu" iddiası yaygın ama güvenilir bir sayfada açılamadı. National Gallery sayfası tablonun V&A'ya uzun süreli ödünç verildiğini söylüyor; müze etiketini kontrol et.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **Crowns around the arch** Three golden crowns sit on each side of the arch. They probably stand for Greece, Trebizond and Asia. | **Kemerdeki taçlar** Kemerin iki yanında üçer altın taç var. Muhtemelen Yunanistan, Trabzon ve Asya'yı simgeliyorlar. | [link](https://www.nationalgallery.org.uk/paintings/gentile-bellini-the-sultan-mehmet-ii) | he included three golden crowns on either side of the arch ... probably intended to represent Greece, Trebizond and Asia, which Mehmet ruled. |
| 2 | hikâye | **Art as diplomacy** In 1479 the sultan asked Venice for a painter. Gentile's visit was diplomacy as much as art. | **Sanatla diplomasi** Fatih 1479'da Venedik'ten bir ressam istedi. Gentile'nin yolculuğu sanat olduğu kadar diplomasiydi. | [link](https://www.nationalgallery.org.uk/paintings/gentile-bellini-the-sultan-mehmet-ii) | in 1479 he sent a request to the Venetian authorities for a portraitist ... Gentile's stay ... was a diplomatic as well as artistic mission |
| 3 | sanat tarihindeki yeri | **The sultan Europe wanted** Europe was eager for images of the sultan. A later copy even reworked his pose for European eyes. | **Avrupa'nın merakı** Avrupa sultanın resmini görmeye meraklıydı. Sonraki bir kopya duruşunu bile Avrupalılara göre değiştirdi. | [link](https://qm.org.qa/en/stories/all-stories/collection-highlight-sultan-mehmed-portrait-/) | not merely a copy, but a reinvention and was made for European audiences. They were eager for images of the Sultan |

## The Hunters in the Snow

> 2-3. maddeler Smarthistory yazısı (David Boffa), Utah Valley University üzerinden. Bruegel'in "ilk" olduğu iddia edilmiyor.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **A poor day's catch** The hunters bring home just one fox. It hangs from the spear on the left hunter's shoulder. | **Kıt bir av** Avcılar köye tek bir tilkiyle dönüyor. Tilki, soldaki avcının omzundaki mızrakta asılı. | [link](https://artsandculture.google.com/asset/hunters-in-the-snow-winter-pieter-bruegel-the-elder/WgFmzFNNN74nUg?hl=en) | Their catch is poor: a single fox dangling from the spear the hunter on the left carries on his shoulder. |
| 2 | teknik | **Alps in the lowlands** The flat Netherlands has no such peaks. Bruegel added mountains like the Alps he saw on a trip to Italy. | **Ovada Alpler** Düz Felemenk'te böyle dağlar yok. Bruegel, İtalya yolculuğunda gördüğü Alpleri andıran dağlar ekledi. | [link](https://uen.pressbooks.pub/arth2720/chapter/pieter-bruegel-the-elder-hunters-in-the-snow-winter/) | no such landscape in the Netherlands ... jagged mountains reminiscent of the Alps, which he saw on a journey to Italy in the 1550s. |
| 3 | sanat tarihindeki yeri | **Landscape takes the lead** Old calendar pictures showed each month's work. Bruegel gave the landscape as much weight, or more. | **Başrolde manzara** Eski takvim resimleri her ayın işlerini gösterirdi. Bruegel ise manzaraya en az onlar kadar önem verdi. | [link](https://uen.pressbooks.pub/arth2720/chapter/pieter-bruegel-the-elder-hunters-in-the-snow-winter/) | a long tradition ... of portraying the months of the year ... chosen to give as much or more emphasis to the landscapes than to the depicted activities |

## Whistler's Mother

> Orsay'ın metni Google Arts & Culture üzerinden (musee-orsay.fr 403).

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **A picture in the picture** The framed print on the wall is View of the Thames, a nod to Whistler's own experiments with prints. | **Tablonun içinde tablo** Duvardaki çerçeveli resim bir Thames manzarası. Whistler'ın baskı denemelerine küçük bir selam. | [link](https://artsandculture.google.com/asset/portrait-of-the-artist-s-mother/2QH4InLXWX6UMQ?hl=en) | experimentation with prints, to which View of the Thames hanging on the wall is an allusion. |
| 2 | teknik | **Arranged in grey and black** Its real title is Arrangement in Grey and Black No. 1: a study in strict lines and neutral tones. | **Gri ve siyahın düzeni** Asıl adı Gri ve Siyah Düzenleme No. 1. Resim sade çizgiler ve yalın tonlarla kurulu. | [link](https://artsandculture.google.com/asset/portrait-of-the-artist-s-mother/2QH4InLXWX6UMQ?hl=en) | Arrangement in Grey and Black No. 1 ... in its linear austerity and chromatic rigour dominated by neutral tones |
| 3 | sanat tarihindeki yeri | **Harmony over story** Whistler soon dropped storytelling. He gave his works musical titles, putting harmony before subject. | **Konu değil, uyum** Whistler kısa süre sonra hikâye anlatmayı bıraktı. Eserlerine müzik adları verip konudan çok uyuma baktı. | [link](https://artsandculture.google.com/asset/portrait-of-the-artist-s-mother/2QH4InLXWX6UMQ?hl=en) | Dropping all pretence at anecdote, Whistler soon gave nothing but musical subtitles to his paintings, insisting on the musical notion of harmony rather than that of subject matter. |

## The Third of May 1808

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **One lantern, all the light** The lantern on the ground is the only light in the scene. It sits between the man in white and the soldiers. | **Tek bir fener** Yerdeki fener sahnenin tek ışığı. Beyaz gömlekli adamla askerlerin tam arasında duruyor. | [link](https://courses.lumenlearning.com/suny-arthistory2/chapter/third-of-may-1808) | The lantern that sits between him and the firing squad is the only source of light in the painting |
| 2 | hikâye | **Like a martyr** The man in white takes the place of the crucified Christ. His right hand even shows wound marks. | **Çarmıhtaki gibi** Beyaz gömlekli adam çarmıhtaki İsa'nın yerini alıyor. Sağ elinde bile İsa'nınki gibi yara izleri var. | [link](https://courses.lumenlearning.com/suny-arthistory2/chapter/third-of-may-1808) | takes the place of the Crucified Christ ... Close inspection of the victim's right hand also shows stigmata |
| 3 | sanat tarihindeki yeri | **Followed by Manet, Picasso** Manet and Picasso both drew on it for their own paintings of political killings. | **Manet'ye, Picasso'ya ilham** Manet de Picasso da siyasi cinayetleri resmederken bu tablodan ilham aldı. | [link](https://courses.lumenlearning.com/suny-arthistory2/chapter/third-of-may-1808) | both Manet and Picasso used it for inspiration in their own portrayals of political murders |

## The Arnolfini Portrait

> "Yeri" alıntısı National Gallery sayfasındaki sesli betimlemeden.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **Who is in the mirror?** The round mirror on the back wall shows two men coming into the room. One of them raises his arm. | **Aynada kim var?** Arka duvardaki yuvarlak ayna, odaya giren iki adamı gösteriyor. Biri kolunu kaldırmış. | [link](https://www.nationalgallery.org.uk/paintings/jan-van-eyck-the-arnolfini-portrait) | On the back wall, a large convex mirror reflects two men coming into the room, one of whom also raises his arm. |
| 2 | hikâye | **Jan van Eyck was here** Above the mirror he signed: Jan van Eyck was here, 1434. He may be one of the two men in the mirror. | **Jan van Eyck buradaydı** Aynanın üstüne şunu yazdı: Jan van Eyck buradaydı, 1434. Aynadaki iki adamdan biri belki de kendisi. | [link](https://www.nationalgallery.org.uk/paintings/jan-van-eyck-the-arnolfini-portrait) | Immediately above the mirror is a flamboyant signature: Johannes de Eyck fuit hic ... Could the man in mirror be van Eyck himself, with his servant, coming on a visit? |
| 3 | sanat tarihindeki yeri | **What oil paint can do** One of the earliest Western paintings to show off how real oil paint can make people and things look. | **Yağlı boyanın gücü** Yağlı boyanın insanları ve eşyaları ne kadar gerçek gösterebildiğini sergileyen ilk Batı resimlerinden. | [link](https://www.nationalgallery.org.uk/paintings/jan-van-eyck-the-arnolfini-portrait) | it was one of the earliest paintings in Western Europe to show off the ability of oil paint to create realistic depictions of objects and people. |

## The School of Athens

> 2-3. maddeler Segnatura Odası fresklerinin tamamı hakkında (Vatikan Müzeleri oda sayfası).

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **Pointing to the sky** At the centre, Plato points upward with his book Timaeus. Aristotle stands beside him holding his Ethics. | **Parmak göğe** Ortada Platon, elinde Timaios kitabıyla yukarıyı gösteriyor. Yanındaki Aristoteles Etik'i tutuyor. | [link](https://www.museivaticani.va/content/museivaticani/en/collezioni/musei/stanze-di-raffaello/stanza-della-segnatura/scuola-di-atene.html) | In the centre Plato points upwards with a finger and holds his book Timeus in his hand, flanked by Aristotle with Ethics |
| 2 | hikâye | **Made for the pope's library** Pope Julius II used this room as his library. On its walls, this scene stands for philosophy. | **Papanın kütüphanesi için** Bu oda papanın kütüphanesi ve çalışma odasıydı. Duvarlardaki bu sahne felsefeyi temsil eder. | [link](https://www.museivaticani.va/content/museivaticani/en/collezioni/musei/stanze-di-raffaello/stanza-della-segnatura/stanza-della-segnatura.html) | Originally the room was used by Julius II ... as a library and private office ... rational Truth is illustrated in the School of Athens (philosophy). |
| 3 | sanat tarihindeki yeri | **High Renaissance begins** These frescoes were Raphael's first work in the Vatican. They mark the beginning of the High Renaissance. | **Yüksek Rönesans başlıyor** Raffaello'nun Vatikan'daki ilk işi bu fresklerdi. Yüksek Rönesans'ın başlangıcı sayılırlar. | [link](https://www.museivaticani.va/content/museivaticani/en/collezioni/musei/stanze-di-raffaello/stanza-della-segnatura/stanza-della-segnatura.html) | Besides being the first work executed by the great artist in the Vatican they mark the beginning of the high Renaissance. |

## The Card Players

> ⚠️ "Yeri" Met'in Picasso kaydından (Wayback kopyası), seri hakkında, sadece Orsay tablosu değil. 1. madde (şişe ve pipo) zayıf. Alternatif "yeri" (Courtauld): Cézanne'dan önce kâğıt oyunu gürültülü meyhane sahnesiydi, onun işçileri heykel gibi ağırbaşlı.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **Find the bottle and pipe** A bottle stands on the table, and one of the two men is smoking a pipe. Can you spot both? | **Şişeyi ve pipoyu bul** Masada bir şişe duruyor, adamlardan biri de pipo içiyor. İkisini de bulabilir misin? | [link](https://www.pop.culture.gouv.fr/notice/joconde/000PE003753) | LES JOUEURS DE CARTES ... scène (homme, jeu de cartes, divertissement, bouteille, chapeau, fumeur, pipe) ... Paris ; musée d'Orsay |
| 2 | hikâye | **Real farm workers** Workers from the farm on Cézanne's family estate sat for him, often smoking their clay pipes. | **Gerçek çiftlik işçileri** Cézanne'a ailesinin çiftliğinde çalışan işçiler poz verdi, çoğu zaman kil piposunu tüttürerek. | [link](https://courtauld.ac.uk/gallery/exhibitions/cezannes-card-players/) | the farm on his estate, the Jas de Bouffan. A number of different farm workers came to sit for him over the years, often smoking their clay pipes. |
| 3 | sanat tarihindeki yeri | **Picasso joined the game** In 1914 Picasso saw men dressed like Cézanne's card players in Avignon cafés and made works inspired by them. | **Picasso da masaya oturdu** Picasso 1914'te Avignon kahvelerinde Cézanne'ın adamlarına benzeyenleri gördü, onlardan esinlenip resim yaptı. | [link](https://www.metmuseum.org/art/collection/search/483564) | In the cafés of Avignon, he saw men dressed identically to those in Cézanne's late paintings, and he made a number of works inspired by the cardplayers |

## The Raft of the Medusa

> Üçü de Louvre'un ziyaretçi rotası sayfasından. "150 kişiden 15'i kurtuldu" çıkarıldı: iki Louvre sayfası 15 ve 10 diyor.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **The cloth at the top** The pile of bodies leads up to a dark-skinned man waving a cloth. With slavery hotly debated, that mattered. | **Tepede sallanan bez** Yığılmış bedenler gözü bez sallayan siyahi adama taşır. Kölelik hararetle tartışılırken bu önemliydi. | [link](https://www.louvre.fr/en/explore/visitor-trails/beyonce-and-jay-z-s-louvre-highlights/the-raft-of-the-medusa) | draws the eye upwards to the figure waving a cloth: the fact that he is dark-skinned was significant ... when the abolition of slavery was a burning issue. |
| 2 | hikâye | **A fresh scandal** To stand apart from history painters, Géricault chose a scandal from two years before: the Medusa wreck. | **Taze bir skandal** Géricault klasik tarih ressamlarından ayrılmak istedi. İki yıl önce skandal olan Medusa'nın batışını seçti. | [link](https://www.louvre.fr/en/explore/visitor-trails/beyonce-and-jay-z-s-louvre-highlights/the-raft-of-the-medusa) | decided to paint a contemporary subject ... to distinguish himself from traditional history painters. He opted for an event that had caused a scandal two years earlier |
| 3 | sanat tarihindeki yeri | **Castaways as heroes** Nameless castaways painted like ancient heroes. Once a scandal, now one of the first great Romantic paintings. | **Kazazedeler kahraman oldu** Adsız kazazedeler antik kahramanlar gibi. Önce skandal oldu, sonra ilk büyük Romantik tablolardan sayıldı. | [link](https://www.louvre.fr/en/explore/visitor-trails/beyonce-and-jay-z-s-louvre-highlights/the-raft-of-the-medusa) | depicted anonymous castaways in a style generally reserved for ancient heroes ... seen as scandalous ... gained a reputation as one of the first great Romantic paintings |

## Dance at Le Moulin de la Galette

> Orsay metni, Google Arts & Culture üzerinden.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **Spots of sunlight** Look for round spots of light on the dancers' straw hats. It is sun filtering through the acacia leaves. | **Yapraklardan süzülen güneş** Dansçıların hasır şapkalarındaki yuvarlak lekelere bak. Akasya yapraklarından süzülen güneş bunlar. | [link](https://www.larousse.fr/encyclopedie/oeuvre/Moulin_de_la_Galette/126778) | tamisée par le feuillage des acacias... en éclaboussant de taches rondes les canotiers des danseurs |
| 2 | hikâye | **Painted on the spot** A friend who also posed for Renoir said it was painted entirely on site, in the dance garden itself. | **Yerinde boyandı** Renoir'a modellik de yapan bir arkadaşı, tablonun baştan sona dans bahçesinde yapıldığını anlatır. | [link](https://www.larousse.fr/encyclopedie/oeuvre/Moulin_de_la_Galette/126778) | D'après le témoignage de Georges Rivière, ami et modèle occasionnel de Renoir, le tableau fut peint « entièrement sur place » |
| 3 | sanat tarihindeki yeri | **Renoir's big statement** His key work of the mid-1870s, shown at the 1877 Impressionist exhibition. Critics disliked its blur. | **Renoir'ın büyük çıkışı** 1870'lerin ortasındaki en önemli eseri, 1877 İzlenimci sergisindeydi. Eleştirmenler bulanıklığını sevmedi. | [link](https://artsandculture.google.com/asset/dance-at-le-moulin-de-la-galette/rQEx7CtGiKE3yg) | doubtless Renoir's most important work of the mid 1870's and was shown at the Impressionist exhibition in 1877 ... prompted negative reactions from contemporary critics. |

## The Swing

> Değişmedi.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **A flying slipper** Find the slipper flying off her foot. Her young lover is on the left, her elderly husband on the right. | **Uçan pabuç** Ayağından fırlayan pabucu bul. Solda genç sevgilisi, sağda yaşlı kocası var. | [link](https://www.wallacecollection.org/art/collection/collection-highlights/les-hazards-heureux-de-lescarpolette-swing/) | between her elderly husband on the right and her young lover on the left... The force of the swing causes one of her slippers to fly off |
| 2 | hikâye | **A bishop was the plan** A courtier wanted his mistress on a swing, pushed by a bishop. The first painter refused and sent Fragonard. | **Planda bir piskopos vardı** Bir saraylı, metresini bir piskoposun ittiği salıncakta görmek istedi. İlk ressam reddedip Fragonard'ı önerdi. | [link](https://artsandculture.google.com/asset/the-swing-jean-honor%C3%A9-fragonard/HgHhMSaHgUZPSQ) | to paint his young mistress on a swing, pushed by a bishop... Doyen... refused and suggested Fragonard. |
| 3 | sanat tarihindeki yeri | **Copied again and again** It has become the template for countless caricatures and is ever more popular with today's designers. | **Defalarca taklit edildi** Sayısız karikatüre kalıp oldu. Bugün sanatçılar ve tasarımcılar onu giderek daha çok seviyor. | [link](https://artsandculture.google.com/asset/the-swing-jean-honor%C3%A9-fragonard/HgHhMSaHgUZPSQ) | It has been used as a template for countless caricatures and is increasingly popular with contemporary artists and designers. |

## The Gleaners

> "Yeri" Met Heilbrunn yazısından (Wayback kopyası).

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **A rider on the right** Spot the lone man on horseback on the right. He is probably a steward, checking that the rules are kept. | **Sağdaki atlı** Sağda tek başına duran atlıyı bul. Büyük ihtimalle bir kâhya; kurallara uyuluyor mu, ona bakıyor. | [link](https://artsandculture.google.com/asset/gleaners/GgHsT2RumWxbtw) | The man on horseback, isolated on the right, is probably a steward... he also makes sure that the gleaners respect the rules |
| 2 | hikâye | **Grain left behind** Poor women were allowed into the fields at sunset to pick up the leftover grain, one ear at a time. | **Geride kalan başaklar** Yoksul kadınlar gün batarken tarlaya girip yerde kalan başakları tek tek toplayabilirdi. | [link](https://artsandculture.google.com/asset/gleaners/GgHsT2RumWxbtw) | They were authorised to go quickly through the fields at sunset to pick up, one by one, the ears of corn |
| 3 | sanat tarihindeki yeri | **Scandal at the Salon** Its honest look at rural poverty shocked the 1857 Salon. Its subject seemed politically subversive. | **Salonda skandal** 1857 Salonu'nda kırsal yoksulluğu açıkça göstermesi skandal yarattı. Konusu siyasi açıdan tehlikeli bulundu. | [link](https://www.metmuseum.org/toah/hd/rlsm/hd_rlsm.htm) | The Gleaners ... exhibited at the Salon of 1857, created a scandal because of its honest depiction of rural poverty ... Millet's choice of subject was considered politically subversive |

## The Fighting Temeraire

> "Yeri" National Gallery sayfasından: yelkenden buhara geçişin simgesi ve İngiltere'nin en sevilen tablolarından. 2005 BBC anketi kaynağı açılmadığı için yok.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **A ghost ship** Turner swapped the ship's real black and yellow paint for white and gold, so it glides like a ghost. | **Hayalet gemi** Turner geminin siyah-sarı boyasını beyaz ve altına çevirdi. Gemi bir hayalet gibi süzülür. | [link](https://www.nationalgallery.org.uk/paintings/joseph-mallord-william-turner-the-fighting-temeraire) | replaced the original black and yellow paintwork with white and gold, giving the ship a ghostly presence |
| 2 | teknik | **An imagined voyage** Turner probably never saw the old Trafalgar warship towed away to be scrapped. He rebuilt it from reports. | **Hayal edilmiş bir yolculuk** Turner, Trafalgar gazisi geminin hurdaya çekilişini büyük ihtimalle görmedi. Sahneyi haberlerden kurdu. | [link](https://www.nationalgallery.org.uk/paintings/joseph-mallord-william-turner-the-fighting-temeraire) | It is unlikely that Turner witnessed the ship being towed; instead, he imaginatively recreated the scene using contemporary reports. |
| 3 | sanat tarihindeki yeri | **Sail gives way to steam** At sunset, its last trip stands for sail giving way to steam. It is one of Britain's best-loved paintings. | **Yelkenden buhara** Gün batımındaki son yolculuğu, yelkenin buhara yenilişini simgeler. İngiltere'nin en sevilen tablolarından. | [link](https://www.nationalgallery.org.uk/paintings/joseph-mallord-william-turner-the-fighting-temeraire) | Set against a blazing sunset, the last voyage of the Temeraire takes on a greater symbolic meaning, as the age of sail gives way to the age of steam. ... remains one of the National Gallery's – and Britain's – most popular paintings. |

## Las Meninas

> Picasso sayısı Museu Picasso Barcelona'dan; "Goya ve Manet" kısmı Larousse'tan ("inspirera directement Francisco de Goya, Édouard Manet et, surtout, Pablo Picasso"). Prado sayfası 403.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **Look in the mirror** Find the small mirror on the back wall. In it you can see the king and queen of Spain. | **Aynaya bak** Arka duvardaki küçük aynayı bul. İçinde İspanya kralı ile kraliçesi görünüyor. | [link](https://www.larousse.fr/encyclopedie/oeuvre/les_M%C3%A9nines_ou_la_Famille_de_Philippe_IV/132735) | le couple royal, dont l'image se reflète dans le miroir du fond |
| 2 | hikâye | **The painter paints himself** Velázquez painted himself at work on the royal couple, next to Princess Margarita and two maids of honour. | **Ressam kendini de çizdi** Velázquez kendini kral ile kraliçeyi resmederken çizdi. Yanında küçük prenses ve iki nedimesi var. | [link](https://www.larousse.fr/encyclopedie/oeuvre/les_M%C3%A9nines_ou_la_Famille_de_Philippe_IV/132735) | l'infante Marguerite avec deux demoiselles d'honneur... en train de peindre le couple royal |
| 3 | sanat tarihindeki yeri | **Picasso's 44 answers** Between August and December 1957, Picasso painted 44 versions of it. Goya and Manet had drawn on it too. | **Picasso'dan 44 yanıt** Picasso 1957'de ağustostan aralığa bu tablonun 44 farklı yorumunu yaptı. Goya ve Manet de ondan beslenmişti. | [link](https://museupicassobcn.cat/microsite/oblidant-velazquez-las-meninas/presentacio_en.htm) | Between August and December 1957 ... Picasso embarked on a comprehensive analysis of Las Meninas ... forty-four interpretations of the Velázquez picture |

## The Sleeping Gypsy

> Değişmedi.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **The lion only sniffs** Rousseau said the lion picks up her scent but does not eat her. Find her mandolin and water jar. | **Aslan sadece kokluyor** Rousseau'ya göre aslan kadının kokusunu alır ama onu yemez. Yanındaki mandolini ve su testisini bul. | [link](https://artsandculture.google.com/asset/the-sleeping-gypsy-henri-rousseau/4gGIGzr3QW9xkw) | a mandolin player, lies with her jar beside her (a vase with drinking water)... A lion chances to pass by, picks up her scent yet does not devour her. |
| 2 | hikâye | **A toll collector's dream** Rousseau collected tolls for the city of Paris and taught himself to paint, for the most part. | **Gümrükçünün rüyası** Rousseau Paris'te gümrük memuruydu. Resmi büyük ölçüde kendi kendine öğrendi. | [link](https://artsandculture.google.com/asset/the-sleeping-gypsy-henri-rousseau/4gGIGzr3QW9xkw) | A toll collector for the city of Paris, Rousseau was largely a self-taught painter |
| 3 | sanat tarihindeki yeri | **Loved by the avant-garde** His sharp colours and dreamlike images struck a chord with Picasso, Kandinsky and Frida Kahlo. | **Öncülerin gözdesi** Keskin renkleri ve masalsı görüntüleri Picasso'yu, Kandinsky'yi ve Frida Kahlo'yu etkiledi. | [link](https://artsandculture.google.com/asset/the-sleeping-gypsy-henri-rousseau/4gGIGzr3QW9xkw) | his sharp colors, fantastic imagery, and precise outlines... struck a chord with a younger generation of avant-garde painters, including Pablo Picasso, Vasily Kandinsky, and Frida Kahlo. |

## A Bar at the Folies-Bergère

> Ayna "neye bakmalı"ya taşındı; yeşil botlar çıkarıldı.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **A mirror that bends** In the mirror, the barmaid and her customer sit too far to the right. Manet ignored normal perspective. | **Kuralları esneten ayna** Aynada barmen kız ve müşterisi fazla sağda duruyor. Manet olağan perspektife hiç aldırmadı. | [link](https://courtauld.ac.uk/highlights/a-bar-at-the-folies-bergere/) | Ignoring normal perspective, Manet has shifted their reflection to the right. |
| 2 | hikâye | **Posed in the studio** It was painted entirely in Manet's studio, where a barmaid named Suzon came to pose. | **Stüdyoya gelen barmen** Tablo baştan sona Manet'nin atölyesinde yapıldı. Suzon adında bir barmen kız gelip poz verdi. | [link](https://courtauld.ac.uk/highlights/a-bar-at-the-folies-bergere/) | the final work was painted entirely in his studio, where a barmaid named Suzon came to pose. |
| 3 | sanat tarihindeki yeri | **Manet's last big picture** His last major painting. Salon visitors were startled: it looks like a portrait, yet never names its sitter. | **Manet'nin son büyük tablosu** Son büyük eseri. Salon ziyaretçileri şaşırdı: portre gibi duruyor ama kimin portresi olduğunu söylemiyor. | [link](https://courtauld.ac.uk/highlights/a-bar-at-the-folies-bergere/) | Manet's last major painting ... a startling painting for Salon visitors ... it seems to follow the traditional format of portraiture but does not name its subject. |

## The Great Wave off Kanagawa

> "Learn the Basics" bölümünün tablosu (specs/038-learn-the-basics). Metinleri `painting-facts.json`'da değil, `src/features/basics/painting.ts` içinde ve sadece İngilizce; TR sütunu sadece kontrol için. Görsel The Met (JP1847), bilgiler V&A'daki başka bir baskının sayfasından ve müzenin bir etiketinden. Düzeltince `npm test` yeter, sync gerekmez.

| # | Tür | EN | TR | Kaynak | Dayanak |
|---|---|---|---|---|---|
| 1 | neye bakmalı | **Find the tiny mountain** Mount Fuji sits small and calm in the hollow of the giant wave. | **Minik dağı bul** Fuji Dağı dev dalganın oyuğunda küçücük ve sakin duruyor. | [link](https://collections.vam.ac.uk/item/O73124/thirty-six-views-of-mount-woodblock-print-katsushika-hokusai/) | Mount Fuji is pictured through the hollow of a giant wave which threatens to engulf the boats below |
| 2 | teknik | **A bold new blue** It uses Prussian blue, an imported colour that had recently become popular in Japan. | **Cesur, yepyeni bir mavi** Prusya mavisiyle basıldı: Japonya'da kısa süre önce tutulmaya başlayan, ithal bir renk. | [V&A, 2024 etiketi](https://collections.vam.ac.uk/item/O422706/chidori-jewel-river-famous-place-woodblock-print-utagawa-kunisada), [V&A, dalga](https://collections.vam.ac.uk/item/O73124/thirty-six-views-of-mount-woodblock-print-katsushika-hokusai/) | Developed in Europe around 1705, it became widely available and affordable in Japan from 1829 via Chinese traders. This prompted a fashion for 'blue-printed pictures' (aizuri-e). / It also made plentiful use of Prussian blue |
| 3 | sanat tarihindeki yeri | **Japan's most famous print** In 1905, part of it appeared on the cover of Debussy's La Mer. | **Japonya'nın en ünlü baskısı** 1905'te bir parçası Debussy'nin La Mer eserinin kapağında yer aldı. | [V&A](https://collections.vam.ac.uk/item/O73124/thirty-six-views-of-mount-woodblock-print-katsushika-hokusai/), [Sibley Library](https://www.esm.rochester.edu/sibley/la-mer2/) | This print is the most celebrated of the series, and indeed of all Japanese prints. / As the cover illustration of the first edition, Durand used a detail from The Great Wave off Kanagawa |

> 2. madde: V&A'nın dalga sayfası aynı renge "expensive and rare" diyor; müzenin daha yeni etiketi (28 Kasım 2024'ten beri) 1829'dan sonra bollaştığını ve ucuzladığını yazıyor. Metin yeni etikete göre; "rare" ve "expensive" yazılmadı.
