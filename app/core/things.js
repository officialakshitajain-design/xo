// What XO can draw, and the words people use for it, in English, Hinglish and Hindi.
// One line each: name of the drawing | how it behaves | height, as part of the picture | words.
//   stand: on the ground   head: only a head is drawn, so it looks out from behind leaves   air: in the sky
//   float: on water   swim: under water   build: a building   tree   flower   object: food and things, shown large
const LINES = `
tiger|stand|.27|tiger,sher,baagh,शेर,बाघ
lion|head|.27|lion,babbar sher,singh,सिंह
cat|stand|.24|cat,kitten,kitty,billi,बिल्ली
black-cat|stand|.24|black cat,kali billi,काली बिल्ली
dog|stand|.25|dog,puppy,kutta,kutte,कुत्ता,कुत्ते
cow|stand|.3|cow,gaay,gai,गाय
elephant|stand|.4|elephant,haathi,hathi,हाथी
horse|stand|.34|horse,ghoda,ghode,घोड़ा,घोड़े
deer|stand|.3|deer,hiran,हिरण,हिरन
rabbit|stand|.2|rabbit,bunny,khargosh,खरगोश
fox|head|.23|fox,lomdi,लोमड़ी
wolf|head|.25|wolf,bhediya,भेड़िया
bear|head|.28|bear,bhalu,भालू
panda|head|.27|panda,पांडा
monkey|stand|.24|monkey,bandar,बंदर
gorilla|stand|.3|gorilla
giraffe|stand|.5|giraffe,जिराफ
zebra|stand|.33|zebra,ज़ेब्रा
rhinoceros|stand|.33|rhino,rhinoceros,gainda,गैंडा
hippopotamus|stand|.32|hippo,hippopotamus
two-hump-camel|stand|.35|camel,oont,unt,ऊंट,ऊँट
goat|stand|.24|goat,bakri,बकरी
ewe|stand|.24|sheep,lamb,bhed,भेड़
pig|stand|.22|pig,suar
kangaroo|stand|.3|kangaroo
chipmunk|stand|.16|squirrel,chipmunk,gilehri,गिलहरी
hedgehog|stand|.14|hedgehog
sloth|stand|.24|sloth
turtle|stand|.16|turtle,tortoise,kachhua,कछुआ
frog|head|.15|frog,mendak,मेंढक
snake|stand|.18|snake,saanp,सांप
crocodile|stand|.2|crocodile,alligator,magarmach,मगरमच्छ
dragon|stand|.36|dragon
t-rex|stand|.4|dinosaur,dino,t-rex,डायनासोर
unicorn|head|.3|unicorn
peacock|stand|.32|peacock,mor,mayur,मोर
rooster|stand|.2|rooster,cock,murga,मुर्गा
chicken|stand|.2|chicken,hen,murgi,मुर्गी
baby-chick|stand|.13|chick
penguin|stand|.24|penguin,पेंगुइन
flamingo|stand|.32|flamingo
owl|stand|.18|owl,ullu,उल्लू
parrot|stand|.18|parrot,tota,तोता
duck|float|.14|duck,battakh,बत्तख
swan|float|.18|swan,hans,हंस
bird|air|.09|bird,birds,sparrow,chidiya,pakshi,चिड़िया,पक्षी
eagle|air|.15|eagle,hawk,baaz,बाज
dove|air|.11|dove,pigeon,kabootar,कबूतर
butterfly|air|.1|butterfly,butterflies,titli,titliyan,तितली,तितलियां
honeybee|air|.07|bee,honeybee,madhumakkhi
bat|air|.1|bat,bats,chamgadar
lady-beetle|stand|.08|ladybug,ladybird
snail|stand|.11|snail
fish|swim|.13|fish,machli,machhli,मछली
tropical-fish|swim|.13|tropical fish,goldfish,colourful fish
dolphin|swim|.24|dolphin,डॉल्फिन
whale|swim|.3|whale,व्हेल
shark|swim|.26|shark,शार्क
octopus|swim|.2|octopus
jellyfish|swim|.18|jellyfish
crab|stand|.12|crab,kekda,केकड़ा
woman-standing|stand|.36|woman,lady,girl,aurat,mahila,ladki,mother,mom,mummy,maa,sister,behen,महिला,लड़की,औरत,मां,माँ
man-standing|stand|.37|man,boy,guy,person,aadmi,ladka,father,dad,papa,brother,bhai,आदमी,लड़का
people-hugging|stand|.33|couple,hug,hugging,lovers,shaadi,shadi,wedding,marriage,शादी,friends,dost,दोस्त
woman-walking|stand|.36|woman walking,girl walking
man-walking|stand|.37|man walking,boy walking,traveller,traveler
woman-running|stand|.33|woman running,girl running,runner
man-running|stand|.33|man running,boy running,running
woman-dancing|stand|.36|dancer,dancing,dance,woman dancing,girl dancing,naach,नाच,नाचती लड़की,नाचती हुई लड़की,naachti ladki
man-dancing|stand|.36|man dancing,boy dancing
woman-in-lotus-position|stand|.27|yoga,meditating,meditation,girl sitting,woman sitting,yog,योग,ध्यान
man-in-lotus-position|stand|.27|man sitting,boy sitting,monk,sadhu,साधु
man-biking|stand|.32|cyclist,cycling,man on a bicycle,boy cycling
person-surfing|float|.24|surfer,surfing
person-rowing-boat|float|.2|rowing,boatman,rower,naavik
woman-farmer|head|.28|farmer,kisan,किसान
astronaut|air|.3|astronaut,spaceman,अंतरिक्ष यात्री
princess|head|.28|princess,queen,rani,rajkumari,रानी,राजकुमारी
prince|head|.28|prince,king,raja,राजा
santa-claus|head|.28|santa,santa claus
baby|head|.2|baby,child,kid,bachcha,bachha,बच्चा
robot|head|.25|robot,रोबोट
ghost|air|.2|ghost,bhoot,भूत
snowman|stand|.32|snowman
deciduous-tree|tree|.5|tree,trees,ped,पेड़,वृक्ष
evergreen-tree|tree|.52|pine,pine tree,fir
palm-tree|tree|.55|palm,palm tree,coconut tree,nariyal
cactus|tree|.32|cactus
christmas-tree|tree|.52|christmas tree,xmas tree
sunflower|flower|.25|sunflower,sunflowers,surajmukhi,सूरजमुखी
rose|flower|.2|rose,roses,gulab,गुलाब
tulip|flower|.2|tulip,tulips,flower,flowers,phool,फूल
lotus|float|.12|lotus,kamal,कमल
bouquet|object|.3|bouquet,guldasta
mushroom|flower|.13|mushroom
house|build|.34|house,home,ghar,makaan,घर,मकान
hut|build|.26|hut,huts,cottage,jhopdi,झोपड़ी,झोंपड़ी
houses|build|.32|houses
castle|build|.42|castle,palace,fort,mahal,kila,महल,किला
hindu-temple|build|.42|temple,mandir,मंदिर
mosque|build|.42|mosque,masjid,taj mahal,मस्जिद
church|build|.42|church
school|build|.34|school,विद्यालय,स्कूल
derelict-house|build|.34|haunted house
tent|build|.24|tent,camp,camping
ferris-wheel|build|.45|ferris wheel,mela,fair,मेला
auto-rickshaw|stand|.23|auto,rickshaw,auto rickshaw,ऑटो
automobile|stand|.18|car,gaadi,गाड़ी,कार
racing-car|stand|.13|racing car,race car,sports car
bus|stand|.25|bus,बस
motor-scooter|stand|.19|scooter,scooty
motorcycle|stand|.2|motorcycle,motorbike,bike,बाइक
bicycle|stand|.21|bicycle,cycle,साइकिल
locomotive|stand|.24|train,rail,ट्रेन,रेलगाड़ी
tractor|stand|.24|tractor,ट्रैक्टर
sailboat|float|.27|boat,sailboat,naav,kashti,नाव
passenger-ship|float|.27|ship,cruise,jahaz,जहाज
airplane|air|.18|airplane,plane,aeroplane,flight,hawai jahaz,हवाई जहाज
helicopter|air|.18|helicopter
rocket|air|.27|rocket,spaceship,spacecraft,रॉकेट
flying-saucer|air|.18|ufo,flying saucer
kite|air|.17|kite,kites,patang,पतंग
balloon|air|.17|balloon,balloons,gubbara,gubbare,गुब्बारा,गुब्बारे
red-paper-lantern|air|.13|lantern,lanterns
ringed-planet|air|.2|planet,saturn,ग्रह
diya-lamp|object|.13|diya,diyas,diye,deepak,lamp,दीया,दीये,दीपक
wrapped-gift|object|.24|gift,present,tohfa,तोहफा
birthday-cake|object|.3|cake,birthday cake,केक
shortcake|object|.28|pastry
cupcake|object|.26|cupcake,muffin
doughnut|object|.26|donut,doughnut
cookie|object|.24|cookie,biscuit
croissant|object|.24|croissant
bread|object|.24|bread
hot-beverage|object|.26|coffee,tea,chai,cup of coffee,cup of tea,चाय,कॉफी
bubble-tea|object|.3|bubble tea,milkshake,cold coffee
teapot|object|.26|teapot
pizza|object|.3|pizza,पिज्जा,पिज़्ज़ा
hamburger|object|.28|burger,hamburger,बर्गर
french-fries|object|.28|fries,french fries
curry-rice|object|.26|curry,biryani,बिरयानी
steaming-bowl|object|.28|noodles,ramen,soup
taco|object|.26|taco
ice-cream|object|.28|ice cream,आइसक्रीम
soft-ice-cream|object|.3|ice cream cone,softy
mango|object|.26|mango,aam,आम
red-apple|object|.26|apple,seb,सेब
banana|object|.26|banana,kela,केला
strawberry|object|.26|strawberry
watermelon|object|.26|watermelon,tarbuj,तरबूज
grapes|object|.26|grapes,angoor,अंगूर
tangerine|object|.24|orange fruit,santra,संतरा
pineapple|object|.32|pineapple,ananas
coconut|object|.24|coconut
carrot|object|.26|carrot,gajar
books|object|.26|books,book,kitab,किताब,किताबें
open-book|object|.17|open book,reading,reading a book,padhna,पढ़ती,पढ़ता,पढ़ते
graduation-cap|object|.24|graduation
laptop|object|.26|laptop,computer
mobile-phone|object|.28|phone,mobile
camera|object|.24|camera
guitar|object|.32|guitar,गिटार
musical-notes|air|.14|music,musical notes
cricket-game|object|.3|cricket,cricket bat,क्रिकेट
soccer-ball|object|.22|football,soccer,ball,गेंद
basketball|object|.22|basketball
trophy|object|.3|trophy,winner
red-heart|object|.28|heart,love,dil,pyaar,दिल,प्यार
gem-stone|object|.24|diamond,gem
crown|object|.22|crown,taj
light-bulb|object|.28|bulb,light bulb,idea
umbrella|object|.28|umbrella,chhata,छाता
teddy-bear|object|.28|teddy,teddy bear
high-heeled-shoe|object|.24|heels,sandal
running-shoe|object|.22|shoe,shoes,sneaker,joota,जूते
dress|object|.32|dress,gown
sari|object|.32|sari,saree,साड़ी
lipstick|object|.28|lipstick,makeup
shopping-bags|object|.26|shopping,shopping bag
party-popper|object|.24|party,celebration
scissors|object|.24|scissors,salon
flexed-biceps|object|.26|gym,muscle,fitness
spiral-shell|object|.13|shell,seashell
fire|object|.24|fire,bonfire,campfire,aag,आग
`;

export const THINGS = Object.fromEntries(LINES.trim().split('\n').map((line) => {
  const [art, how, size, words] = line.split('|');
  return [art, { art, how, size: Number(size), words: words.split(',') }];
}));
// Small parts of a scene that XO adds itself.
export const EXTRAS = ['cloud', 'herb', 'seedling', 'coral', 'cityscape', 'sparkles', 'maple-leaf', 'cherry-blossom', 'confetti-ball'];

// A drawing is also known by its own name, such as "hot beverage", unless that already means something else.
const byWord = new Map([...Object.values(THINGS).map((t) => [t.art.replace(/-/g, ' '), t.art]), ...Object.values(THINGS).flatMap((t) => t.words.map((w) => [w, t.art]))]);
const MOST_WORDS = 5;
const MANY = new Set('fish machli मछली ladies women men children butterflies titliyan diye deepak gubbare tare phool kitaben तितलियां दीये गुब्बारे किताबें जूते'.split(' '));
const SINGLE = new Set('bus lotus cactus octopus rhinoceros hippopotamus fries noodles heels gas'.split(' ')); // these end in s without being many
const plain = (w) => (byWord.has(w) ? w : ['s', 'es'].map((end) => w.endsWith(end) && w.slice(0, -end.length)).find((x) => x && byWord.has(x)) || (w.endsWith('ies') && byWord.has(`${w.slice(0, -3)}y`) && `${w.slice(0, -3)}y`) || '');

// Finds the drawings a line of words asks for, longest names first, so "palm tree" is not also "tree".
// Returns the words nobody claimed, so XO can say what it could not draw.
export function findThings(words) {
  const found = [];
  const left = [];
  for (let i = 0; i < words.length;) {
    let n = Math.min(MOST_WORDS, words.length - i);
    let hit = '';
    for (; n > 0; n -= 1) { hit = plain(words.slice(i, i + n).join(' ')); if (hit) break; }
    if (!hit) { left.push({ word: words[i], at: i }); i += 1; continue; }
    const last = words[i + n - 1];
    found.push({ art: byWord.get(hit), said: words.slice(i, i + n).join(' '), many: MANY.has(last) || (/[^s]s$/.test(last) && !SINGLE.has(last)), at: i });
    i += n;
  }
  return { found, left };
}
