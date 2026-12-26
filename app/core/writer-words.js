// What XO can say by itself about common topics, in English and Hinglish. No brain writes this.
// Every point is general advice that holds without knowing the person: [say it in English, in Hinglish, what to show].

export const PACKS = [
  { is: /\b(?:coffee|espresso|cappuccino|latte|cafe|café)\b/i, tags: ['coffee', 'coffeelover', 'coffeetime', 'homebrew'], points: [
    ['Use fresh beans and grind them just before you brew. Old powder tastes flat.', 'Fresh beans lo aur banane se theek pehle grind karo. Purana powder flat lagta hai.', 'Beans going into the grinder, close up'],
    ['Let boiling water rest for half a minute first. Water that is too hot makes coffee bitter.', 'Ubalte paani ko aadha minute rukne do. Zyada garam paani coffee ko kadwa kar deta hai.', 'Steam rising from the kettle'],
    ['Measure your coffee. Two level spoons for one cup is a good start, then adjust.', 'Coffee naap kar daalo. Ek cup ke liye do level spoon se shuru karo, phir adjust karo.', 'A level spoon, then the cup'],
    ['Warm the cup before you pour. Your coffee stays hot for longer.', 'Pour karne se pehle cup garam kar lo. Coffee der tak garam rehti hai.', 'Hot water swirling in an empty cup'],
    ['Keep the packet closed, dry and away from light. Do not leave it open.', 'Packet ko band, dry aur light se door rakho. Khula mat chhodo.', 'Closing a jar and putting it in a cupboard']] },
  { is: /\b(?:chai|tea)\b/i, tags: ['chai', 'chailover', 'tealover', 'chaitime'], points: [
    ['Crush the ginger and cardamom fresh. That is where the smell comes from.', 'Adrak aur elaichi taaza kooto. Khushboo wahin se aati hai.', 'Crushing ginger, close up with sound'],
    ['Boil the spices in water first, before the tea leaves go in.', 'Pehle masale paani mein ubaalo, patti baad mein.', 'Spices bubbling in water'],
    ['Do not boil the leaves for too long. The tea turns bitter, not strong.', 'Patti ko zyada der mat ubaalo. Chai strong nahi, kadwi ho jaati hai.', 'Leaves going in and the colour changing'],
    ['Add the milk, then let it rise once or twice on a low flame.', 'Doodh daalo, phir dheemi aanch par ek do baar uthne do.', 'Milk tea rising in the pan'],
    ['Strain it from a little height. You get a light foam on top.', 'Thodi unchai se chaano. Upar halka jhaag aata hai.', 'Slow pour into a glass']] },
  { is: /\b(?:skin ?care|skin|sunscreen|face ?wash|acne|glow)\b/i, tags: ['skincare', 'skincareroutine', 'skincaretips', 'simpleskincare'], points: [
    ['Wear sunscreen every morning, even on cloudy days, and put it on again if you stay outside.', 'Har subah sunscreen lagao, badal ho tab bhi, aur bahar ho to dobara lagao.', 'Two fingers of sunscreen, then your face'],
    ['Try one new product at a time. If something goes wrong, you know which one it was.', 'Ek baar mein ek hi naya product try karo. Kuch galat ho to pata chalega kaunsa tha.', 'One bottle moved to the front of the shelf'],
    ['Do a patch test behind your ear before it goes on your face.', 'Face par lagane se pehle kaan ke peeche patch test karo.', 'A small dab behind the ear'],
    ['Put moisturiser on while your skin is still a little damp.', 'Skin halki geeli ho tabhi moisturiser lagao.', 'Patting your face with a towel, then cream'],
    ['Keep it simple: cleanser, moisturiser, sunscreen. Do that every day before you buy more.', 'Simple rakho: cleanser, moisturiser, sunscreen. Aur kharidne se pehle roz yeh karo.', 'Three products in a row']] },
  { is: /\b(?:make ?up|lipstick|foundation|eyeliner|kajal)\b/i, tags: ['makeup', 'makeuptips', 'everydaymakeup', 'makeuptutorial'], points: [
    ['Start with moisturiser and give it a few minutes. Makeup sits better on calm skin.', 'Moisturiser se shuru karo aur kuch minute do. Makeup behtar baithta hai.', 'Before: bare face in daylight'],
    ['Check your foundation in daylight, not under a yellow bulb.', 'Foundation ka shade din ki roshni mein check karo, yellow bulb mein nahi.', 'Walking from the mirror into daylight'],
    ['Use less than you think, and build it in thin layers.', 'Jitna lagta hai usse kam lo, aur patli layers mein lagao.', 'A tiny amount on the back of your hand'],
    ['Blend down to your neck, so no line shows.', 'Gardan tak blend karo, taaki line na dikhe.', 'Side view of the jaw, blending'],
    ['Wash your brushes every week or two. Dirty brushes look patchy.', 'Brushes har ek do hafte mein dho lo. Gande brush se patchy lagta hai.', 'Brushes under running water']] },
  { is: /\b(?:fitness|gym|work ?outs?|exercise|weight ?loss|running|walking|yoga|home workout)\b/i, tags: ['fitness', 'fitnessjourney', 'workout', 'healthyhabits'], points: [
    ['Start so small that you cannot say no. Ten minutes today beats an hour next Monday.', 'Itna chhota shuru karo ki mana na kar sako. Aaj ke das minute agle Monday ke ek ghante se behtar hain.', 'A timer set to ten minutes'],
    ['Fix the time. Same hour every day, and you stop arguing with yourself.', 'Time fix karo. Roz same time, to khud se behas khatam.', 'Shoes on, clock behind you'],
    ['Warm up first. Two or three easy minutes before anything hard.', 'Pehle warm up karo. Mushkil se pehle do teen aasan minute.', 'Slow stretches, side view'],
    ['Learn the form before you add weight or speed.', 'Weight ya speed badhane se pehle form seekho.', 'One slow, clean repeat'],
    ['Write down what you did. Seeing the days add up keeps you going.', 'Jo kiya woh likho. Din judte dekh kar himmat milti hai.', 'Ticking a calendar']] },
  { is: /\b(?:bak(?:e|ing|ery|er)|cakes?|cookies|brownies?|bread)\b/i, tags: ['baking', 'homebaker', 'bakingtips', 'freshbaked'], points: [
    ['Weigh your ingredients. A cup of flour is never the same twice.', 'Ingredients tol kar lo. Ek cup maida har baar alag hota hai.', 'Flour falling onto a scale'],
    ['Heat the oven fully before anything goes in.', 'Kuch bhi daalne se pehle oven poora garam karo.', 'The oven light turning on'],
    ['Stop mixing as soon as the flour disappears. More mixing makes it tough.', 'Maida mix hote hi ruk jao. Zyada mix karne se hard ho jaata hai.', 'Folding the batter slowly'],
    ['Keep the oven door closed for the first half, or the cake can sink.', 'Pehle aadhe time oven ka door mat kholo, cake baith sakta hai.', 'Looking through the oven glass'],
    ['Let it cool before you cut or decorate it. Yes, waiting is the hard part.', 'Kaatne ya sajane se pehle thanda hone do. Haan, wait karna hi mushkil hai.', 'The cake on a rack, then the first slice']] },
  { is: /\b(?:cook(?:ing)?|food|recipes?|kitchen|biryani|paneer|dosa|snacks?|tiffin|meals?|lunch|dinner|breakfast)\b/i, tags: ['homecooking', 'easyrecipes', 'foodreels', 'desifood'], points: [
    ['Cut everything before you turn on the gas. Cooking gets calm.', 'Gas on karne se pehle sab kaat lo. Cooking shaant ho jaati hai.', 'Small bowls in a row, from above'],
    ['Heat the pan first, then the oil, then the food. It sticks less.', 'Pehle pan garam, phir tel, phir khana. Kam chipakta hai.', 'Oil shimmering in the pan'],
    ['Add salt little by little and taste as you go. You cannot take it out.', 'Namak thoda thoda daalo aur chakhte raho. Baad mein nikaal nahi sakte.', 'A pinch of salt, then a taste'],
    ['Do not crowd the pan. Give the pieces space and they brown well.', 'Pan mat bharo. Jagah do to achha brown hota hai.', 'Pieces sizzling with space between'],
    ['Finish with something fresh: lemon, coriander or a spoon of ghee.', 'Aakhir mein kuch fresh daalo: nimbu, dhaniya ya ek chammach ghee.', 'The last squeeze of lemon, slow motion']] },
  { is: /\b(?:fashion|outfits?|clothes|clothing|saree|sari|lehenga|kurta|style|styling|dress(?:es)?|jewell?ery|boutique)\b/i, tags: ['fashionreels', 'outfitideas', 'styletips', 'ootd'], points: [
    ['Fit first. A simple outfit that fits beats an expensive one that does not.', 'Pehle fit. Simple outfit jo fit ho, mehenge se behtar lagta hai.', 'Pinning a sleeve, then the full look'],
    ['Pick one hero piece and keep the rest quiet.', 'Ek hero piece chuno, baaki sab simple rakho.', 'The one piece, close up'],
    ['Stay with two or three colours in one look.', 'Ek look mein do ya teen colour hi rakho.', 'Three items laid side by side'],
    ['Steam or iron it. Nothing changes a look faster.', 'Press kar lo. Look isse sabse jaldi badalta hai.', 'Before and after a quick steam'],
    ['Wear one thing three ways before you buy another.', 'Naya kharidne se pehle ek cheez teen tarah se pehno.', 'Three quick cuts, same piece, three looks']] },
  { is: /\b(?:travel(?:ling|ing)?|trips?|vacation|holiday plan|goa|hotels?|packing|road ?trip)\b/i, tags: ['travelreels', 'traveltips', 'travelindia', 'tripplanning'], points: [
    ['Save your maps and tickets offline before you leave home.', 'Ghar se nikalne se pehle maps aur tickets offline save karo.', 'Phone screen, then your bag'],
    ['Pack outfits, not single clothes. Half the bag, no confusion.', 'Outfits pack karo, alag alag kapde nahi. Aadha bag, zero confusion.', 'Folding one full outfit'],
    ['Reach the famous place early in the morning. Softer light, fewer people.', 'Famous jagah subah jaldi pahuncho. Soft light, kam bheed.', 'The empty place at sunrise'],
    ['Keep one free afternoon with no plan. That is where the stories happen.', 'Ek dopahar bina plan ke rakho. Kahaniyan wahin banti hain.', 'Walking down a random street'],
    ['Ask a local where they eat, not where tourists eat.', 'Local logon se poocho woh kahan khaate hain.', 'A small food stall, then your plate']] },
  { is: /\b(?:stud(?:y|ying)|exams?|students?|notes|college|school|learning)\b/i, tags: ['studytips', 'studygram', 'examprep', 'studentlife'], points: [
    ['Close the book and say it in your own words. If you cannot, read it again.', 'Kitaab band karke apne shabdon mein bolo. Na bol pao to dobara padho.', 'Closing the book and speaking'],
    ['Study in short rounds: 25 minutes on, 5 minutes off.', 'Chhote rounds mein padho: 25 minute padhai, 5 minute break.', 'A timer on the desk'],
    ['Put the phone in another room, not face down next to you.', 'Phone doosre kamre mein rakho, paas mein ulta karke nahi.', 'Leaving the phone outside the door'],
    ['Do old question papers early, not in the last week.', 'Purane question papers jaldi karo, aakhri hafte mein nahi.', 'Pen moving on a paper'],
    ['Revise yesterday before you start today.', 'Aaj shuru karne se pehle kal ka revise karo.', 'Flipping back one page']] },
  { is: /\b(?:sav(?:e|ing) money|money|budget(?:ing)?|personal finance|finance|expenses?)\b/i, tags: ['moneytips', 'savingmoney', 'budgeting', 'moneyhabits'], points: [
    ['Write down every spend for one week. Do not change anything, just look.', 'Ek hafte har kharcha likho. Kuch badlo mat, bas dekho.', 'Typing a small amount into your phone'],
    ['Move your savings on the day the money comes, not from what is left.', 'Paise aate hi savings alag karo, bache hue se nahi.', 'A calendar with one date circled'],
    ['Check your subscriptions. Cancel the one you forgot you had.', 'Subscriptions check karo. Jo bhool gaye the woh cancel karo.', 'Scrolling a list of subscriptions'],
    ['Wait one day before you buy anything you did not plan.', 'Jo plan mein nahi tha, use kharidne se pehle ek din ruko.', 'Closing a shopping cart'],
    ['Build a small emergency fund first. Even a little is a start.', 'Pehle chhota emergency fund banao. Thoda bhi shuruaat hai.', 'Coins or notes going into a jar']] },
  { is: /\b(?:instagram growth|content creat(?:ion|or|ors)|social media|reels|followers|creators?|personal brand(?:ing)?)\b/i, tags: ['contentcreator', 'reelstips', 'socialmediatips', 'creatorlife'], points: [
    ['Say the point in the first second. Do not start with your name.', 'Pehle second mein point bolo. Naam se shuru mat karo.', 'Straight to camera, already talking'],
    ['One reel, one idea. Save the second idea for the next reel.', 'Ek reel, ek idea. Doosra idea agli reel ke liye rakho.', 'One sticky note on the wall'],
    ['Put words on the screen. Many people watch without sound.', 'Screen par words daalo. Bahut log bina sound ke dekhte hain.', 'The same shot without, then with text'],
    ['Film three reels in one sitting. Showing up gets easier.', 'Ek baar mein teen reels shoot karo. Regular rehna aasan hota hai.', 'Changing your top between takes'],
    ['Read your comments. Your next idea is in there.', 'Comments padho. Agla idea wahin hai.', 'Scrolling comments and pointing at one']] },
  { is: /\b(?:design(?:er|ing)?|logos?|branding|posters?|typography|canva|interiors?)\b/i, tags: ['graphicdesign', 'designtips', 'branding', 'designprocess'], points: [
    ['Decide the one thing people must see first. Make that the biggest.', 'Decide karo log sabse pehle kya dekhein. Usko sabse bada banao.', 'A messy layout, then one big element'],
    ['Use two fonts at most.', 'Zyada se zyada do fonts use karo.', 'Five fonts turning into two'],
    ['Leave empty space. It is not wasted, it makes the rest look better.', 'Khaali jagah chhodo. Woh waste nahi, baaki ko behtar dikhati hai.', 'Removing things one by one'],
    ['Line things up. One clean edge fixes half of the problems.', 'Cheezein line mein rakho. Ek clean edge aadhi problem theek kar deta hai.', 'Dragging text to a guide line'],
    ['Look at it small, on a phone. If you cannot read it there, change it.', 'Phone par chhota karke dekho. Wahan na padha jaye to badlo.', 'The design shrinking on a phone']] },
  { is: /\b(?:photograph(?:y|er)|photos|camera|video editing|editing|videograph(?:y|er))\b/i, tags: ['phonephotography', 'photographytips', 'videoediting', 'contentcreation'], points: [
    ['Clean your lens. It takes two seconds and changes every shot.', 'Lens saaf karo. Do second lagte hain aur har shot badal jaata hai.', 'Wiping the phone camera'],
    ['Stand facing soft daylight. It beats any filter.', 'Khidki ki taraf muh karo. Soft light har filter se behtar hai.', 'Turning from dark to light'],
    ['Tap on the face and lower the brightness a little before you shoot.', 'Face par tap karo aur shoot se pehle brightness thodi kam karo.', 'The phone screen while you adjust'],
    ['Move your feet, not the zoom.', 'Zoom nahi, khud paas jao.', 'Stepping closer, same subject'],
    ['Cut on movement. The change feels smooth and nobody notices it.', 'Movement par cut karo. Change smooth lagta hai.', 'Two clips joined on a hand move']] },
  { is: /\b(?:small business|business|start ?up|shop|selling|entrepreneur(?:ship)?|freelanc(?:e|er|ing)|marketing)\b/i, tags: ['smallbusiness', 'smallbusinessindia', 'businesstips', 'supportsmall'], points: [
    ['Talk to five customers before you change your product.', 'Product badalne se pehle paanch customers se baat karo.', 'You on a call, taking notes'],
    ['Say who it is for in one line. Everyone is not an answer.', 'Ek line mein bolo yeh kiske liye hai. Sab ke liye, yeh jawab nahi hai.', 'Writing one line on paper'],
    ['Show how it is made. People buy from people.', 'Dikhao kaise banta hai. Log logon se kharidte hain.', 'Hands at work'],
    ['Reply fast. A quick answer often wins the order.', 'Jaldi reply karo. Aksar order wahi jeet-ta hai.', 'Typing a reply, message sent'],
    ['Write down money in and money out every single day.', 'Roz likho kitna aaya aur kitna gaya.', 'A simple notebook page']] },
  { is: /\b(?:morning|productiv(?:e|ity)|routine|habits?|time management|self ?care|motivation)\b/i, tags: ['productivitytips', 'dailyroutine', 'goodhabits', 'morningroutine'], points: [
    ['Choose tomorrow\'s one big task tonight.', 'Kal ka ek bada kaam aaj raat chuno.', 'Writing one line before bed'],
    ['Keep the phone away for the first half hour of the day.', 'Din ke pehle aadhe ghante phone door rakho.', 'The phone in a drawer, curtains opening'],
    ['Do the hard thing first, while your head is fresh.', 'Mushkil kaam pehle karo, jab dimaag fresh ho.', 'Sitting down and starting'],
    ['If it takes two minutes, do it now.', 'Do minute ka kaam hai to abhi karo.', 'Washing one cup, making the bed'],
    ['Missed a day? Fine. Just do not miss two.', 'Ek din chhoot gaya? Koi baat nahi. Bas do mat chhodna.', 'A calendar with one gap']] },
  { is: /\b(?:home decor|decor|home|room|cleaning|organi[sz](?:e|ing|ation))\b/i, tags: ['homedecor', 'homeorganization', 'roommakeover', 'hometips'], points: [
    ['Take things out before you bring new things in.', 'Naya laane se pehle purana nikaalo.', 'An empty shelf'],
    ['Use lamps, not only the big ceiling light.', 'Sirf ceiling light nahi, lamps bhi use karo.', 'Ceiling light off, lamp on'],
    ['Group small things on a tray. Mess turns into a display.', 'Chhoti cheezein tray par rakho. Mess bhi display lagta hai.', 'Loose items moving onto a tray'],
    ['Repeat one colour three times in the room.', 'Room mein ek colour teen baar repeat karo.', 'Pointing at three matching things'],
    ['Give everything a home. Tidying then takes five minutes.', 'Har cheez ki jagah fix karo. Phir safai paanch minute ki hai.', 'Fast clip of putting things away']] },
  { is: /\b(?:plants?|garden(?:ing)?|balcony)\b/i, tags: ['plantparent', 'indoorplants', 'gardeningtips', 'balconygarden'], points: [
    ['Put a finger in the soil. Water only if it feels dry.', 'Mitti mein ungli daalo. Sookhi ho tabhi paani do.', 'A finger in the soil'],
    ['Make sure the pot has a hole. Wet roots rot.', 'Pot mein hole hona chahiye. Geeli jadein sad jaati hain.', 'Turning a pot over'],
    ['Turn the pot a little every week, so it grows straight.', 'Har hafte pot thoda ghumao, taaki seedha badhe.', 'Turning the plant'],
    ['Wipe the leaves. Dust blocks the light.', 'Patte ponchho. Dhool light rokti hai.', 'Wiping one leaf, before and after'],
    ['Start with an easy one, like a money plant or a snake plant.', 'Aasan plant se shuru karo, jaise money plant ya snake plant.', 'Your easiest plant']] },
];

// For any other topic. These lines are true without knowing the facts, so nothing is made up.
export const STORIES = [
  { id: 'process', hook: ['If you have never seen how {t} really works, watch this.', 'Agar tumne {t} ko kabhi paas se nahi dekha, to yeh dekho.'], points: [
    ['This is how it starts.', 'Shuruaat aise hoti hai.', 'The very first step, close up'],
    ['This is the part most people never see.', 'Yeh woh part hai jo zyada log kabhi nahi dekhte.', 'The messy middle: hands, tools, mistakes'],
    ['It is slower than it looks, and that is the point.', 'Yeh jitna lagta hai usse slow hai, aur wahi baat hai.', 'One detail, filmed slowly'],
    ['This is where it comes together.', 'Yahan sab jud-ta hai.', 'The moment it starts to look right'],
    ['And this is how it ends.', 'Aur ant aisa hota hai.', 'The result, held up to the camera']], end: ['Want the full version? Tell me in the comments.', 'Full version chahiye? Comment mein batao.'] },
  { id: 'question', hook: ['Be honest. What is the first thing you think of when I say {t}?', 'Sach batao. {t} sunte hi sabse pehle kya yaad aata hai?'], points: [
    ['Most of us have already made up our mind about it.', 'Hum mein se zyada log pehle hi soch chuke hote hain.', 'You, looking at the camera'],
    ['So here is my side, in one line.', 'To meri taraf se ek line mein.', 'Say your own one line about it here'],
    ['And here is what made me think so.', 'Aur yeh dekh kar mujhe aisa laga.', 'The thing, place or moment that shows why'],
    ['You may see it differently, and I want to know.', 'Ho sakta hai tum alag socho, aur mujhe jaanna hai.', 'Lean in, softer voice'],
    ['Think about it for a second.', 'Ek second socho.', 'Pause. Let the shot breathe']], end: ['Agree or disagree? One word in the comments.', 'Agree ya disagree? Comment mein ek word.'] },
  { id: 'day', hook: ['Come with me. {t}, from start to finish.', 'Mere saath chalo. {t}, shuru se ant tak.'], points: [
    ['First, the setup.', 'Pehle, taiyaari.', 'Getting everything ready, fast cuts'],
    ['Then, the real work.', 'Phir, asli kaam.', 'You doing it, from the side'],
    ['This bit is my favourite.', 'Yeh part mera favourite hai.', 'The best looking moment'],
    ['This bit, not so much.', 'Yeh part, itna nahi.', 'Something going a little wrong'],
    ['And done.', 'Aur ho gaya.', 'The final look, then your face']], end: ['Follow along for the next one.', 'Agla dekhne ke liye follow karo.'] },
];
export const OFFER = { id: 'offer', hook: ['Wait, do not scroll past this. {t}.', 'Ruko, ise scroll mat karo. {t}.'], points: [
  ['This is what you get.', 'Yeh milega.', 'The product, close up, in good light'],
  ['Look at the detail.', 'Detail dekho.', 'One slow shot of the best part'],
  ['This is how it looks when you use it.', 'Use karne par aisa dikhta hai.', 'Someone wearing, using or eating it'],
  ['It is made with care, and you can see it.', 'Pyaar se bana hai, aur dikhta bhi hai.', 'Packing one order by hand'],
  ['Pick your favourite before it is gone.', 'Khatam hone se pehle apna favourite chuno.', 'A quick line-up of all the options']], end: ['Send me a message to order. Date and price are in the caption.', 'Order ke liye message karo. Date aur price caption mein hai.'], others: [['New this week: {t}.', 'Is hafte naya: {t}.'], ['You asked, so here it is: {t}.', 'Tumne maanga tha, to yeh raha: {t}.']] };
export const INTRO = { id: 'intro', hook: ['You do not know me yet, so here is the 30 second version.', 'Tum mujhe abhi nahi jaante, to yeh raha short version.'], points: [
  ['This is what I do.', 'Yeh mera kaam hai.', 'You doing your work, no posing'],
  ['This is what I am learning right now.', 'Abhi yeh seekhna chal raha hai.', 'A real, unfinished thing on your desk'],
  ['And this is what you will see here.', 'Aur yahan tumhe yeh dikhega.', 'Three very fast clips from your page'],
  ['No perfect life. Just the real process.', 'Perfect life nahi. Bas asli process.', 'A small mistake, and you laughing'],
  ['If that sounds good, stay.', 'Achha laga to ruk jao.', 'Straight to camera']], end: ['Follow if you want to see what comes next.', 'Aage kya hota hai dekhna hai to follow karo.'], others: [['Three things you should know before you follow me.', 'Follow karne se pehle teen baatein jaan lo.'], ['Hi, we have not met yet.', 'Hi, hum abhi mile nahi hain.']] };

export const HOOKS = [
  ['3 tips for {t} I wish I knew sooner.', '{t} ke 3 tips jo mujhe pehle pata hone chahiye the.'],
  ['New to {t}? Save this.', '{t} mein naye ho? Ise save karo.'],
  ['You are not bad at {t}. You just missed these.', 'Tum {t} mein bure nahi ho. Bas yeh miss kar diya.'],
  ['Try this before you give up on {t}.', '{t} chhodne se pehle yeh try karo.'],
  ['Nobody told me this about {t}.', '{t} ke baare mein yeh kisi ne nahi bataya.'],
  ['If I had to start {t} again, I would do this first.', 'Agar {t} dobara shuru karna ho, to pehle yeh.'],
  ['The small change that makes {t} easier.', 'Chhota sa change jo {t} ko aasan banata hai.'],
  ['Stop scrolling if you care about {t}.', '{t} pasand hai to ruk jao.'],
  ['What {t} looks like when nobody is watching.', '{t} asal mein aisa hota hai.'],
  ['I tried {t} so you know what to expect.', 'Maine {t} try kiya, taaki tumhe pata ho kya expect karna hai.'],
  ['One thing about {t} we do not talk about.', '{t} ki ek baat jo koi nahi karta.'],
  ['{t}, but make it simple.', '{t}, lekin simple tarike se.'],
];

export const IDEAS = [
  ['3 quick tips for {t}, one per shot', '{t} ke 3 quick tips, har shot mein ek'], ['Before and after: {t}', 'Before aur after: {t}'],
  ['A day of {t}, in 30 seconds', '{t} ka ek din, 30 second mein'], ['The mistake everyone makes with {t}, and the fix', '{t} mein sabki common galti, aur uska fix'],
  ['Answer the question people ask you most about {t}', '{t} par sabse zyada poocha jaane wala sawaal'], ['Behind the scenes of {t}, with real sound', '{t} ke peeche ka scene, asli sound ke saath'],
  ['What I would buy first for {t}, and what I would skip', '{t} ke liye pehle kya kharidun, aur kya nahi'], ['{t} on a small budget', 'Kam budget mein {t}'],
  ['Expectation and reality: {t}', 'Expectation aur reality: {t}'], ['Teach a friend {t} on camera', 'Camera par dost ko {t} sikhao'],
  ['This or that: two sides of {t}, let people vote', 'Yeh ya woh: {t} ke do options, logon se vote karao'], ['Your first try at {t} next to your latest one', '{t} ki pehli koshish aur aaj wali saath mein'],
];

// Messages for people. {n} is the name with a comma before it, or nothing. [Square brackets] are for the person to fill in.
export const NOTES = [
  { id: 'birthday', is: /\b(?:birth ?day|bday|b'day|janamdin|janmdin)\b/i, not: /\binvit/i, name: 'birthday message', en: ['Happy birthday{n}! I hope today is full of good food, loud laughs and people who love you. So glad you are in my life.', 'Happy birthday{n}! Another year of you being you, and I would not change a thing. Have the best day.', 'Wishing you a very happy birthday{n}. May this year bring you good health, calm days and a few lovely surprises.'], hi: ['Happy birthday{n}! Aaj ka din khoob saari hansi, achhe khaane aur pyaar se bhara ho. Tum ho to sab achha lagta hai.', 'Janamdin mubarak ho{n}! Hamesha aise hi muskurate raho. Party kab hai?'] },
  { id: 'anniversary', is: /\banniversary\b/i, name: 'anniversary message', en: ['Happy anniversary{n}! Seeing you two together makes everyone around you smile. Here is to many more years.', 'Happy anniversary{n}! Thank you for showing the rest of us what love looks like on ordinary days.'], hi: ['Happy anniversary{n}! Aap dono hamesha aise hi saath aur khush rahein.', 'Shaadi ki saalgirah mubarak ho{n}! Aapka saath hamesha bana rahe.'] },
  { id: 'invite', is: /\binvit(?:e|es|ation|ations)\b/i, name: 'invitation', en: ['Hi{n}! We are having a small [occasion] on [date] at [time], at [place]. It would mean a lot to have you there. Please tell us if you can come.', 'You are invited{n}! Join us for [occasion] on [date], [time], at [place]. Come hungry, and bring your stories.'], hi: ['Hi{n}! [date] ko [time] baje [place] par [occasion] rakha hai. Aap aayenge to bahut achha lagega. Please bata dena.'] },
  { id: 'leave', is: /\b(?:leave (?:application|letter|request|email|mail|message)|(?:application|letter|email|mail|message)\b.*\b(?:leave|day off|chhutti)|sick leave|chhutti)\b/i, name: 'leave request', en: ['Subject: Leave request for [date]\n\nDear [manager or teacher],\n\nI would like to request leave on [date] because [reason]. I will finish my urgent work before then, and [name] can help with anything that cannot wait.\n\nPlease let me know if this is fine.\n\nThank you,\n[your name]', 'Subject: Sick leave today\n\nHello [manager or teacher],\n\nI am not well today and need to rest, so I will not be able to come in. I will update you by the evening about tomorrow.\n\nThank you for understanding,\n[your name]'], hi: ['Namaste [manager ka naam],\n\nMujhe [date] ko [reason] ki wajah se chhutti chahiye. Zaroori kaam pehle poora ho jayega.\n\nPlease approve kar dijiye.\n\nDhanyavaad,\n[aapka naam]'] },
  { id: 'payment', is: /\b(?:payment|invoice|due|dues|pending money)\b/i, name: 'payment reminder', en: ['Hi{n}, I hope you are well. A gentle reminder that the payment of [amount] for [work] was due on [date]. Could you please tell me when I can expect it? Thank you.', 'Hello{n}, following up on invoice [number] for [amount]. If you have already paid, please ignore this and share the reference. If not, could you clear it by [date]? Thanks a lot.'], hi: ['Hi{n}, [work] ka [amount] payment [date] ko due tha. Please bata dijiye kab tak ho jayega. Thank you.'] },
  { id: 'followup', is: /\bfollow(?:ing)?[- ]?up\b/i, name: 'follow-up message', en: ['Hi{n}, just checking in on [topic]. Did you get a chance to look at it? Happy to answer any questions.', 'Hello{n}, I wanted to follow up on my message about [topic]. If now is not a good time, tell me when I should write again.'], hi: ['Hi{n}, [topic] ke baare mein yeh follow up hai. Kya aap dekh paaye? Koi sawaal ho to bata dijiye.'] },
  { id: 'resign', is: /\bresign(?:ation|ing)?\b/i, name: 'resignation letter', en: ['Subject: Resignation\n\nDear [manager],\n\nPlease accept this as my resignation from my role as [role]. My last working day will be [date], as per my notice period.\n\nThank you for the trust and for everything I learned here. I will help hand over my work properly.\n\nKind regards,\n[your name]'], hi: ['Subject: Resignation\n\nDear [manager],\n\nKripya [role] ke pad se mera resignation sweekar karein. Mera last working day [date] hoga. Jo bhi seekha uske liye dhanyavaad. Handover poora ho jayega.\n\n[aapka naam]'] },
  { id: 'sorry', is: /\b(?:sorry|apolog(?:y|ise|ize)|maafi)\b/i, name: 'apology', en: ['I am sorry{n}. What I did hurt you, and I understand why. I will not make excuses. I want to make it right, whenever you are ready to talk.', 'Hi{n}, I have been thinking about what happened, and I was wrong. I am really sorry. You matter to me more than winning an argument.'], hi: ['Sorry{n}. Meri galti thi aur mujhe samajh aata hai ki tumhe bura laga. Koi bahana nahi. Jab tum chaho, baat karte hain.'] },
  { id: 'thanks', is: /\b(?:thank(?:s| you)?|thankyou|gratitude|shukriya|dhanyavaad)\b/i, name: 'thank-you message', en: ['Thank you so much{n}. You did not have to do that, and it made a real difference. I will not forget it.', 'Hi{n}, a small note to say thank you. Your help came at exactly the right time.'], hi: ['Bahut bahut shukriya{n}. Tumne jo kiya usse sach mein bahut madad mili.', 'Thank you{n}! Sahi waqt par tumhara saath mila, hamesha yaad rahega.'] },
  { id: 'congrats', is: /\b(?:congrat\w*|promotion|new job|badhai|mubarak)\b/i, name: 'congratulations message', en: ['Congratulations{n}! You worked hard for this and it shows. So happy for you.', 'This is wonderful news{n}! Congratulations. Now go and celebrate properly.'], hi: ['Bahut bahut badhai ho{n}! Tumhari mehnat rang laayi. Party to banti hai.'] },
  { id: 'getwell', is: /\bget well\b|\brecover/i, name: 'get-well message', en: ['Get well soon{n}. Rest, eat something nice, and let the world wait for a bit. Tell me if you need anything.'], hi: ['Jaldi theek ho jao{n}. Aaram karo, aur kuch chahiye ho to bata dena.'] },
  { id: 'condolence', is: /\b(?:condolences?|sympathy|passed away|rip message)\b/i, name: 'condolence message', en: ['I am so sorry for your loss{n}. I do not have the right words, but I am here, today and in the weeks after. You do not need to reply.'], hi: ['Yeh sunkar bahut dukh hua{n}. Is mushkil waqt mein main aapke saath hoon. Kuch bhi chahiye ho to please batana.'] },
  { id: 'farewell', is: /\bfare ?well\b/i, name: 'farewell message', en: ['Working with you was a joy{n}. Thank you for the help, the patience and the jokes. All the best for what comes next, and stay in touch.'], hi: ['Aapke saath kaam karke bahut achha laga{n}. Aage ke liye all the best, aur touch mein rehna.'] },
  { id: 'missyou', is: /\bmiss(?:ing)? (?:you|u)\b/i, name: 'message', en: ['Hey{n}, I was thinking about you today. I miss our talks. When can we catch up?'], hi: ['Hey{n}, aaj tumhari yaad aayi. Kab mil rahe hain?'] },
  { id: 'morning', is: /\bgood morning\b/i, name: 'good morning message', en: ['Good morning{n}! I hope today is kind to you.', 'Good morning{n}! New day, clean page. Go and write something good on it.'], hi: ['Good morning{n}! Aaj ka din achha jaaye.', 'Suprabhat{n}! Naya din, nayi shuruaat.'] },
  { id: 'night', is: /\bgood night\b/i, name: 'good night message', en: ['Good night{n}. You did enough today. Sleep well.'], hi: ['Good night{n}. Aaj ke liye itna kaafi hai. Achhe se so jao.'] },
  { id: 'festival', is: /\b(diwali|deepavali|holi|eid|christmas|new year|navratri|durga puja|dussehra|raksha ?bandhan|rakhi|ganesh chaturthi|onam|pongal|lohri|makar sankranti|janmashtami|karwa chauth|independence day|republic day|mother'?s day|father'?s day|valentine'?s day|women'?s day)\b/i, name: 'greeting', en: ['Happy {f}{n}! Wishing you and your family joy, good health and a lot of sweet moments.', 'Happy {f}{n}! May this one bring everyone home, fill the table and keep the laughter going late.', 'Warm wishes for {f}{n}. I hope the day is bright and easy.'], hi: ['Happy {f}{n}! Aapko aur aapke parivaar ko dher saari khushiyan aur achhi sehat mile.', '{f} ki bahut bahut shubhkaamnayein{n}! Khush rahiye, muskurate rahiye.'] },
];
