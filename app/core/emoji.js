// The emoji for each drawing in core/things.js, so that games can use the same words.
const LINES = `
tiger 🐅|lion 🦁|cat 🐈|black-cat 🐈‍⬛|dog 🐕|cow 🐄|elephant 🐘|horse 🐎|deer 🦌
rabbit 🐇|fox 🦊|wolf 🐺|bear 🐻|panda 🐼|monkey 🐒|gorilla 🦍|giraffe 🦒|zebra 🦓
rhinoceros 🦏|hippopotamus 🦛|two-hump-camel 🐫|goat 🐐|ewe 🐑|pig 🐖|kangaroo 🦘|chipmunk 🐿️|hedgehog 🦔
sloth 🦥|turtle 🐢|frog 🐸|snake 🐍|crocodile 🐊|dragon 🐉|t-rex 🦖|unicorn 🦄|peacock 🦚
rooster 🐓|chicken 🐔|baby-chick 🐤|penguin 🐧|flamingo 🦩|owl 🦉|parrot 🦜|duck 🦆|swan 🦢
bird 🐦|eagle 🦅|dove 🕊️|butterfly 🦋|honeybee 🐝|bat 🦇|lady-beetle 🐞|snail 🐌|fish 🐟
tropical-fish 🐠|dolphin 🐬|whale 🐋|shark 🦈|octopus 🐙|jellyfish 🪼|crab 🦀|woman-standing 🧍‍♀️|man-standing 🧍‍♂️
people-hugging 🫂|woman-walking 🚶‍♀️|man-walking 🚶‍♂️|woman-running 🏃‍♀️|man-running 🏃‍♂️|woman-dancing 💃|man-dancing 🕺|woman-in-lotus-position 🧘‍♀️|man-in-lotus-position 🧘‍♂️
man-biking 🚴‍♂️|person-surfing 🏄|person-rowing-boat 🚣|woman-farmer 👩‍🌾|astronaut 🧑‍🚀|princess 👸|prince 🤴|santa-claus 🎅|baby 👶
robot 🤖|ghost 👻|snowman ☃️|deciduous-tree 🌳|evergreen-tree 🌲|palm-tree 🌴|cactus 🌵|christmas-tree 🎄|sunflower 🌻
rose 🌹|tulip 🌷|lotus 🪷|bouquet 💐|mushroom 🍄|house 🏠|hut 🛖|houses 🏘️|castle 🏰
hindu-temple 🛕|mosque 🕌|church ⛪|school 🏫|derelict-house 🏚️|tent ⛺|ferris-wheel 🎡|auto-rickshaw 🛺|automobile 🚗
racing-car 🏎️|bus 🚌|motor-scooter 🛵|motorcycle 🏍️|bicycle 🚲|locomotive 🚂|tractor 🚜|sailboat ⛵|passenger-ship 🛳️
airplane ✈️|helicopter 🚁|rocket 🚀|flying-saucer 🛸|kite 🪁|balloon 🎈|red-paper-lantern 🏮|ringed-planet 🪐|diya-lamp 🪔
wrapped-gift 🎁|birthday-cake 🎂|shortcake 🍰|cupcake 🧁|doughnut 🍩|cookie 🍪|croissant 🥐|bread 🍞|hot-beverage ☕
bubble-tea 🧋|teapot 🫖|pizza 🍕|hamburger 🍔|french-fries 🍟|curry-rice 🍛|steaming-bowl 🍜|taco 🌮|ice-cream 🍨
soft-ice-cream 🍦|mango 🥭|red-apple 🍎|banana 🍌|strawberry 🍓|watermelon 🍉|grapes 🍇|tangerine 🍊|pineapple 🍍
coconut 🥥|carrot 🥕|books 📚|open-book 📖|graduation-cap 🎓|laptop 💻|mobile-phone 📱|camera 📷|guitar 🎸
musical-notes 🎶|cricket-game 🏏|soccer-ball ⚽|basketball 🏀|trophy 🏆|red-heart ❤️|gem-stone 💎|crown 👑|light-bulb 💡
umbrella ☂️|teddy-bear 🧸|high-heeled-shoe 👠|running-shoe 👟|dress 👗|sari 🥻|lipstick 💄|shopping-bags 🛍️|party-popper 🎉
scissors ✂️|flexed-biceps 💪|spiral-shell 🐚|fire 🔥
`;
export const EMOJI = Object.fromEntries(LINES.trim().split(/[|\n]/).map((pair) => pair.split(" ")));
