// 《單字王國大冒險 Wordia Quest 2.0》完整劇情腳本
// 遵守零 Emoji 原則；英文教學字以雙大括號 wordId 標記，供 StoryCutsceneModal 渲染為可點擊發音的像素徽章

export const PROLOGUE_SCRIPT = [
  {
    speakerType: 'narrator',
    speakerId: 'book',
    speakerName: '王國編年史',
    iconName: 'book',
    low: '很久以前，單字王國由五顆水晶守護著，大家每天都開心地大聲說英文！',
    high: '在遙遠的 Wordia 單字王國，五顆「詞彙水晶」賦予萬物名字與歌聲，村莊與城鎮每天都充滿歡笑。',
  },
  {
    speakerType: 'monster',
    speakerId: 'lord_mute',
    isBoss: true,
    speakerName: '沈默魔王 Lord Mute',
    low: '突然有一天，沈默魔王把水晶帶走了！果園裡的 {{apple}}（蘋果）差點失去名字。',
    high: '直到某個星夜，沈默魔王 Lord Mute 帶走水晶光輝並施下遺忘迷霧，水果、動物與時鐘都漸漸安靜了下來。',
  },
  {
    speakerType: 'pet',
    speakerId: 'pip',
    speakerName: '小蘋果精靈 Pip',
    low: '勇者，別害怕！跟著我用耳朵聽、用手拼字，一起把 {{red}} 蘋果和朋友救回來吧！',
    high: '別擔心，勇者！只要揮動鉛筆劍，用聽力與拼字咒語喚醒單字，我們一定能照亮整座王國！',
  },
];

export const EPILOGUE_SCRIPT = {
  title: 'Wordia 王國的黎明與新朋友',
  pages: [
    {
      speakerType: 'monster',
      speakerId: 'lord_mute',
      isBoss: true,
      speakerName: '莫特 Mote（原沈默魔王）',
      low: '原來念錯字也沒關係...你們願意當我的 {{friend}}（朋友），教我再說一次嗎？',
      high: '五顆詞彙水晶回到夜空閃耀！莫特卸下斗篷低聲說：「原來就算念錯字，也不會被嘲笑，反而會得到鼓勵啊...」',
    },
    {
      speakerType: 'pet',
      speakerId: 'lumi',
      speakerName: '星光龍狐 Lumi',
      low: '當然可以！只要我們保持 {{kind}}（善良）又 {{brave}}（勇敢），每天都是最棒的練習！',
      high: '星光願望凝結成閃耀的 Lumi！從今以後，莫特回到城堡圖書館陪大家一起大聲朗讀，再也不孤單了。',
    },
    {
      speakerType: 'npc',
      speakerId: 'light_owl',
      speakerName: '光明貓頭鷹導師',
      low: '恭喜你，小勇者！王國又充滿 {{happy}}（快樂）的 {{music}}（音樂）與英文歌聲囉！',
      high: '謝謝你用勇氣與知識守護 Wordia！歡迎隨時重訪各個章節、挑戰小遊戲，繼續追尋閃耀的 {{dream}}！',
    },
  ],
  revisitEasterEgg: {
    speakerType: 'npc',
    speakerId: 'light_owl',
    speakerName: '圖書館員 莫特的紙條',
    low: '莫特在城堡門口留了張小紙條："Hello, {{friend}}! Thank you for being so {{kind}}!"',
    high: '柱子後面傳來莫特害羞卻堅定的練習聲："Hello, {{friend}}! Every word has {{magic}}!" 旁邊還放著給勇者的祝福糖果。',
  },
};

export const CHAPTER_STORIES = {
  orchard: {
    intro: [
      {
        speakerType: 'pet',
        speakerId: 'pip',
        speakerName: '小蘋果精靈 Pip',
        low: '這裡是果園新手村！大樹上的 {{apple}}（蘋果）和 {{banana}}（香蕉）都忘記自己的名字了。',
        high: '歡迎來到果園新手村！村裡的樹葉失去光澤，快到前面找蘋果婆婆，一起找回水果與顏色的英文吧！',
      },
      {
        speakerType: 'hero',
        speakerId: 'hero',
        speakerName: '拼字小勇者',
        low: '交給我吧！我會數到 {{ten}}，還要保護甜滋滋的 {{cake}}（蛋糕）！',
        high: '沒問題！不管是 {{orange}} 柳橙還是香噴噴的 {{bread}}，我們都要把聲音一個一個找回來！',
      },
    ],
    bossPreBattle: [
      {
        speakerType: 'monster',
        speakerId: 'slime_king',
        isBoss: true,
        speakerName: '挑食大史萊姆王',
        low: '哼！我最討厭記顏色和水果了！這些 {{grape}} 和 {{peach}} 全部變成沒名字的果凍吧！',
        high: '咕嚕嚕！水果和數字這麼多種，記不住乾脆全都吞進肚子裡！你能念對它們的英文再說吧！',
      },
    ],
    bossPostPurify: [
      {
        speakerType: 'monster',
        speakerId: 'slime_king',
        isBoss: true,
        speakerName: '挑食大史萊姆王',
        low: '唔...原來 {{red}} 蘋果和 {{green}} 哈密瓜吃起來不一樣！謝謝你教我！',
        high: '大史萊姆王變回圓滾滾的微笑果凍：「對不起，我只是分不清詞彙才生氣的...請收下果園的謝禮！」',
      },
      {
        speakerType: 'pet',
        speakerId: 'pip',
        speakerName: '小蘋果精靈 Pip',
        low: '耶！果園亮起來了！我們的默契又更強大囉！',
        high: '太棒了！果園的水晶恢復光澤，我們也準備好前往迷霧動物森林探險了！',
      },
    ],
    easterEgg: {
      speakerType: 'npc',
      speakerId: 'granny_pip',
      speakerName: '蘋果婆婆 Granny Pip',
      low: '乖孩子，婆婆烤了 {{five}} 個小 {{cake}} 送給動物朋友，森林正等著你喔！',
      high: '聽說史萊姆王現在每天早上都在幫果園擦亮紅蘋果呢！拿著這份蘋果派的祝福往森林出發吧！',
    },
    npcByGrade: {
      low: [
        '你好呀，小勇者！村莊的 {{apple}} 和 {{milk}} 都不會發出聲音了！',
        '連續答對 2 題，果園就會用果香幫你補血喔！仔細聽發音、選對圖案吧！',
      ],
      high: [
        '你好呀，小勇者！沈默魔王偷走了果園裡所有水果與食物的名字！',
        '在史萊姆王面前連續答對 2 題就能獲得果香應援補血！快打開寶箱、讓 {{red}} 與 {{green}} 的果園重現生機吧！',
      ],
    },
    npcPostBoss: {
      low: [
        '太感謝你了！現在大家都記得 {{apple}}、{{bread}} 和 {{ten}} 怎麼念囉！',
        '有空記得回休息小屋喝口蘋果汁再出發！',
      ],
      high: [
        '果園的秋收派對得救了！大史萊姆王也變成愛吃水果的好鄰居呢。',
        '世界地圖已經解鎖下一章，去迷霧動物森林幫助巡守員雷歐吧！',
      ],
    },
    monsterQuips: {
      orchard_m1: {
        low: '咕嚕！我是 {{red}} 的還是 {{green}} 的蘋果史萊姆？',
        high: '咕嚕...我分不清 {{red}} 還是 {{green}}，一口氣吞了太多蘋果變得圓滾滾啦！',
      },
      orchard_m2: {
        low: '餅乾和 {{cake}} 上面要放 {{one}} 顆還是 {{five}} 顆果實呢？',
        high: '我的 {{cake}} 和 {{bread}} 上面到底要放 {{one}} 顆還是 {{five}} 顆莓果？算不出來好苦惱！',
      },
      orchard_m3: {
        low: '把 {{milk}} 倒進 {{grape}} 汁裡，你猜得出哪個是什麼嗎？',
        high: '嘻嘻！我把 {{milk}} 和 {{grape}} 的標籤全撕掉了，念不出名字就別想拿點心！',
      },
    },
  },

  forest: {
    intro: [
      {
        speakerType: 'pet',
        speakerId: 'pip',
        speakerName: '小蘋果精靈 Pip',
        low: '森林裡有好多霧喔！快找巡守員看看 {{cat}}（貓咪）和 {{dog}}（小狗）在哪裡。',
        high: '這裡是迷霧動物森林，連 {{sun}}（太陽）都被厚厚的霧氣遮住了，我們先去和雷歐會合吧！',
      },
      {
        speakerType: 'npc',
        speakerId: 'ranger_leo',
        speakerName: '巡守員雷歐 Ranger Leo',
        low: '小動物找不到回家的大 {{tree}}（樹），大家一起幫幫牠們吧！',
        high: '迷霧讓動物們忘記彼此的英文名字，只有喚醒 {{bird}} 與 {{frog}} 的叫聲才能吹散迷霧！',
      },
    ],
    bossPreBattle: [
      {
        speakerType: 'monster',
        speakerId: 'bear_king',
        isBoss: true,
        speakerName: '迷路大熊王',
        low: '吼嗚...霧好大，我找不到 {{river}}（河流）和我的家了！別靠近我！',
        high: '吼嗚！下著 {{rain}} 又刮著 {{wind}}，我連自己的名字 {{bear}} 都快忘記了，你們快退後！',
      },
    ],
    bossPostPurify: [
      {
        speakerType: 'monster',
        speakerId: 'bear_king',
        isBoss: true,
        speakerName: '迷路大熊王',
        low: '呼...陽光出來了！原來大 {{tree}} 旁邊就是我的家！這顆貓頭鷹蛋送給你！',
        high: '迷霧散去，大熊王露出憨厚的微笑：「謝謝你帶我找到 {{river}}，原來我剛剛不小心壓著這顆精靈蛋睡覺了！」',
      },
      {
        speakerType: 'pet',
        speakerId: 'hooty',
        speakerName: '智慧貓頭鷹 Hooty',
        low: '呼呼！謝謝勇者救出我！以後答選擇題我幫你把錯的刪掉喔！',
        high: '呼呼！整座森林都在唱歌了！讓我成為你的夥伴，一起用火眼金睛看穿迷霧吧！',
      },
    ],
    easterEgg: {
      speakerType: 'npc',
      speakerId: 'ranger_leo',
      speakerName: '森林巡守日誌',
      low: '大熊王在大 {{tree}} 下面睡得好香，旁邊還開出了一朵粉紅 {{flower}}！',
      high: '森林的小路邊多了一束 {{flower}}，大熊王留字條說："Thank you, my {{rabbit}} and {{bird}} friends!"',
    },
    npcByGrade: {
      low: [
        '小動物們在霧裡走散了！快幫 {{cat}}、{{dog}} 和 {{frog}} 找回名字吧！',
        '打大熊王時只要答對就能吹散迷霧、打出更強的攻擊！快救出貓頭鷹 Hooty 喔！',
      ],
      high: [
        '森林裡的小動物們在迷霧中忘記自己的英文名字了！',
        '遇見迷路大熊王時別緊張，答對任何題目都能破霧打出加成傷害，淨化他就能孵化智慧貓頭鷹 Hooty！',
      ],
    },
    npcPostBoss: {
      low: [
        '霧散開了！{{sun}} 出來微笑，小鴨和青蛙都開心地跳起來了！',
        '好好照顧剛加入的 Hooty 喔！',
      ],
      high: [
        '森林的天氣終於放晴，{{elephant}} 和 {{rabbit}} 都沿著河流平安回家了！',
        '下一站是魔法學院城，聽說那裡的黑板正在調皮搗蛋呢。',
      ],
    },
    monsterQuips: {
      forest_m1: {
        low: '嘻嘻！我把 {{cat}} 和 {{dog}} 的腳印混在一起囉！',
        high: '嘻嘻！我把 {{cat}} 的尾巴和 {{dog}} 的腳印交換了，你分得出來誰是誰嗎？',
      },
      forest_m2: {
        low: '一直下 {{rain}} 啦！什麼時候才會看到 {{sun}} 呢？',
        high: '{{rain}} 下個不停，連我的香菇傘都被淋歪了！你有本事把 {{sun}} 叫出來嗎？',
      },
      forest_m3: {
        low: '呼呼 {{wind}} 吹過來！猜猜長鼻子的 {{elephant}} 在哪裡？',
        high: '{{wind}} 呼呼吹！迷霧裡連 {{rabbit}} 和 {{elephant}} 的身影都看不清了呢！',
      },
    },
  },

  academy: {
    intro: [
      {
        speakerType: 'pet',
        speakerId: 'hooty',
        speakerName: '智慧貓頭鷹 Hooty',
        low: '呼呼！學院的天空好多 {{book}}（書本）在飛！我們去找莉莉老師吧！',
        high: '歡迎來到魔法學院城！這裡的文具都在半空中漂浮，拼字老師莉莉一定在等我們幫忙。',
      },
      {
        speakerType: 'npc',
        speakerId: 'miss_lily',
        speakerName: '拼字老師莉莉 Miss Lily',
        low: '把字母排好寫成咒語，就可以用 {{pen}}（筆）打出好厲害的火球！',
        high: '英文單字就是最強的魔法咒語！試着用「拼字火球」與動作動詞擊退搗蛋精靈吧！',
      },
    ],
    bossPreBattle: [
      {
        speakerType: 'monster',
        speakerId: 'chalk_boss',
        isBoss: true,
        speakerName: '搗蛋黑板怪',
        low: '寫錯字好丟臉！我用 {{eraser}}（橡皮擦）把字母全部擦掉，就不用寫字啦！',
        high: '寫錯字就會被扣分！不如把教室裡的 {{book}} 與字母全部擦成一片空白，大家就不用考試了！',
      },
    ],
    bossPostPurify: [
      {
        speakerType: 'monster',
        speakerId: 'chalk_boss',
        isBoss: true,
        speakerName: '搗蛋黑板怪',
        low: '哇...原來寫錯再用 {{eraser}} 重寫一次就好了！謝謝你！',
        high: '黑板怪化回亮晶晶的綠黑板，上面浮現漂亮的字跡："Read, write, and sing!" 粉筆灰中滾出一隻軟綿綿的雲朵貓！',
      },
      {
        speakerType: 'pet',
        speakerId: 'puff',
        speakerName: '星雲法師喵 Puff',
        low: '喵嗚！我最喜歡 {{read}}（閱讀）和拼字了，以後幫你填字母喔！',
        high: '魔法喵！謝謝你讓學院恢復秩序！只要發動我的技能，就能幫你填入字母並打出魔法爆擊！',
      },
    ],
    easterEgg: {
      speakerType: 'npc',
      speakerId: 'miss_lily',
      speakerName: '拼字老師莉莉 Miss Lily',
      low: '黑板上面現在寫著大大的 {{sing}}（唱歌）和微笑圖案呢！',
      high: '其實黑板怪只是太緊張害怕寫錯字；現在同學們都學會用 {{pencil}} 勇敢寫下每個單字了！',
    },
    npcByGrade: {
      low: [
        '歡迎來到魔法學院！用 {{book}} 和 {{pen}} 學習咒語吧！',
        '換不同招式答對可以多存大絕能量喔！用你的 {{ear}}（耳朵）仔細聽、用 {{hand}}（手）點選字母磚！',
      ],
      high: [
        '歡迎來到魔法學院！英文單字與動詞就是最強大的魔法咒語！',
        '輪流切換聽力斬、拼字火球或句型護盾來對付黑板怪，就能觸發換招加成與額外大絕能量！試著拼出 {{pencil}} 與 {{write}} 吧！',
      ],
    },
    npcPostBoss: {
      low: [
        '下課鐘響了，大家開心地一起 {{run}} 和 {{jump}} 吧！',
        '帶著 Puff 繼續往時光小鎮前進喔！',
      ],
      high: [
        '你的拼字魔法連黑板怪都佩服呢！同學們又能安心坐在 {{desk}} 前上課了。',
        '去時光小鎮看看吧，聽說那裡的大時鐘正等著你重新啟動！',
      ],
    },
    monsterQuips: {
      academy_m1: {
        low: '咻咻！我是 {{eraser}} 鳥，要把筆記都擦掉！',
        high: '咻咻！我是 {{eraser}} 鳥，最喜歡把你寫在 {{desk}} 上的單字擦個精光！',
      },
      academy_m2: {
        low: '想要拿回 {{bag}}（書包）裡的筆，先跟我比誰 {{jump}} 得高！',
        high: '咔嚓咔嚓！想拿回 {{bag}} 裡的 {{pencil}}，先試著看誰 {{jump}} 得更高吧！',
      },
      academy_m3: {
        low: '用 {{eye}}（眼睛）看清楚、用 {{ear}}（耳朵）聽仔細喔！',
        high: '墨水飛飛鳥來囉！張大 {{eye}}、豎起 {{ear}}，小心別漏掉任何一個字母！',
      },
    },
  },

  town: {
    intro: [
      {
        speakerType: 'pet',
        speakerId: 'puff',
        speakerName: '星雲法師喵 Puff',
        low: '喵...夕陽下的 {{bus}}（公車）停在路邊都不動了，好安靜喔！',
        high: '我們抵達時光小鎮了！整座城鎮像被按了暫停鍵，連大 {{clock}} 的指針都不再轉動。',
      },
      {
        speakerType: 'npc',
        speakerId: 'grandpa_clock',
        speakerName: '鐘樓爺爺 Grandpa Clock',
        low: '滴答...大家都忘記回 {{home}}（家），也忘了跟 {{mom}} 說早安了。',
        high: '滴答滴答！人們太忙碌忘了生活裡的詞彙，快幫家人與店家找回溫暖的問候與名字吧！',
      },
    ],
    bossPreBattle: [
      {
        speakerType: 'monster',
        speakerId: 'clock_guard',
        isBoss: true,
        speakerName: '健忘鐘樓守衛',
        low: '停下來！只要沒有 {{clock}}（時鐘），大家就不會遲到也不用說再見！',
        high: '別想轉動發條！如果沒有時間流動，就沒有 {{morning}} 和 {{night}} 的道別，這樣不是很好嗎？',
      },
    ],
    bossPostPurify: [
      {
        speakerType: 'monster',
        speakerId: 'clock_guard',
        isBoss: true,
        speakerName: '健忘鐘樓守衛',
        low: '咚——！六點了！原來回家吃 {{mom}} 煮的飯這麼幸福！',
        high: '大時鐘重新敲響清脆的鐘聲！守衛露出溫暖微笑：「原來有了 {{night}} 的晚安，才能期待 {{morning}} 的重逢啊！」',
      },
      {
        speakerType: 'pet',
        speakerId: 'ticky',
        speakerName: '發條小雞 Ticky',
        low: '滴答滴答！我是時鐘裡跳出來的 Ticky，我會幫你補血喔！',
        high: '滴答！大時鐘的黃金齒輪恢復運轉了！以後在戰鬥中，我會準時為你回復體力與連擊能量！',
      },
    ],
    easterEgg: {
      speakerType: 'npc',
      speakerId: 'grandpa_clock',
      speakerName: '夕陽麵包坊的香氣',
      low: '{{mom}} 和 {{dad}} 站在門口揮手說：「歡迎回 {{home}}！」',
      high: '夕陽麵包坊的烤箱叮咚響起，{{cook}} 與 {{grandma}} 端出剛出爐的餅乾，全小鎮都互道著溫暖的晚安。',
    },
    npcByGrade: {
      low: [
        '滴答滴答！鎮上的 {{clock}} 停下來了！',
        '12 秒內答對會有黃金加分，慢慢想也不會扣血喔！幫我們記住 {{mom}}、{{dad}}、{{park}} 和 {{bus}} 吧！',
      ],
      high: [
        '滴答滴答！鎮上的大時鐘因為大家忘記生活單字而停下來了。',
        '對決鐘樓守衛時 12 秒內快答能拿黃金加傷與金幣，超時也沒有任何懲罰喔！一起幫助 {{doctor}}、{{teacher}}，守護 {{school}} 與 {{library}} 吧！',
      ],
    },
    npcPostBoss: {
      low: [
        '叮咚！大時鐘又開始跑了，大家都開心地騎 {{bike}} 回家囉！',
        '最後一關就是城堡了，勇者加油！',
      ],
      high: [
        '時光小鎮的黃昏終於迎來夜色與點點燈火，真是太好了！',
        '穿過前方的星光大道就是沈默魔王城，光明貓頭鷹導師會在那裡指引你。',
      ],
    },
    monsterQuips: {
      town_m1: {
        low: '滴答卡住了！去上學的 {{bus}} 找不到方向啦！',
        high: '發條卡住了！開往 {{school}} 的 {{bus}} 迷路了，我也急得團團轉！',
      },
      town_m2: {
        low: '糟糕！是要去 {{park}} 騎 {{bike}}，還是要回 {{home}} 呢？',
        high: '糟糕！是要去 {{library}} 找 {{teacher}}，還是去 {{park}} 騎 {{bike}}？我全都搞混了！',
      },
      town_m3: {
        low: '叮鈴鈴！{{grandma}} 烤的餅乾都要涼掉啦！',
        high: '叮鈴鈴！鐘聲停了，{{cook}} 做的麵包和 {{grandma}} 的熱湯都要冷掉啦！',
      },
    },
  },

  castle: {
    intro: [
      {
        speakerType: 'pet',
        speakerId: 'ticky',
        speakerName: '發條小雞 Ticky',
        low: '看天上的 {{moon}}（月亮）和 {{star}}（星星）！我們終於到魔王城了！',
        high: '星光在夜空中閃耀！我們一路上收集的單字都在背包裡發光，隨時準備迎向最終挑戰。',
      },
      {
        speakerType: 'npc',
        speakerId: 'light_owl',
        speakerName: '光明貓頭鷹導師',
        low: '沈默魔王其實只是害怕念錯字的孩子...用你的勇氣抱抱他吧！',
        high: '真相就在眼前：Lord Mute 曾是我圖書館裡最怕開口的學生莫特。請用 {{brave}} 與 {{kind}} 的力量喚醒他！',
      },
    ],
    bossPreBattle: [
      {
        speakerType: 'monster',
        speakerId: 'lord_mute',
        isBoss: true,
        speakerName: '沈默魔王 Lord Mute',
        low: '不要過來！只要把單字鎖在 {{castle}}（城堡）裡，就不會有人念錯而被笑！',
        high: '停下！曾經我也想好好念出 {{castle}} 和 {{dragon}}，卻因為念錯被大家取笑...只要世界安靜，就沒人會受傷！',
      },
      {
        speakerType: 'hero',
        speakerId: 'hero',
        speakerName: '拼字小勇者',
        low: '念錯字沒關係呀！我們一起再試一次，你一定做得到！',
        high: '我們在果園、森林和學院都學到了一件事——念錯只是練習的開始！來吧，讓我們用英文單字對決！',
      },
    ],
    bossPostPurify: [
      {
        speakerType: 'monster',
        speakerId: 'lord_mute',
        isBoss: true,
        speakerName: '沈默魔王 Lord Mute',
        low: '真的嗎...你願意當我的 {{friend}}（朋友）嗎？那我要練習說 {{happy}}！',
        high: '紫色暗霧散盡，Lord Mute 取下面具：「原來這才是單字真正的 {{magic}}...謝謝你給了我開口的勇氣！」',
      },
    ],
    easterEgg: {
      speakerType: 'npc',
      speakerId: 'light_owl',
      speakerName: '圖書館的溫暖燈火',
      low: '莫特戴著大眼鏡在城堡裡練習："Hello, {{friend}}!"',
      high: '現在夜晚的星光城堡變成王國最受歡迎的雙語圖書館，莫特正開心地為小 {{dragon}} 念故事呢！',
    },
    npcByGrade: {
      low: [
        '你終於來到星光城堡了！魔王就在前面喔！',
        '打到一半時五顆水晶會幫你補血和大絕全滿！用你最棒的勇氣和 {{star}} 的力量，帶回快樂的 {{music}} 吧！',
      ],
      high: [
        '你終於來到星光城堡了！沈默魔王就在前方不遠處。',
        '別害怕！戰鬥進行到一半時，五顆詞彙水晶會覺醒並賜予你祝福！像真正的 {{knight}} 一樣幫莫特找回笑容吧！',
      ],
    },
    npcPostBoss: {
      low: [
        '太厲害了，小勇者！莫特現在每天都跟大家開心地說英文呢！',
        '謝謝你把歡笑與 {{music}} 帶回 Wordia 王國！',
      ],
      high: [
        '從果園到星光城堡，你不僅收集了王國的詞彙，也救回了圖書館最珍貴的夥伴！',
        '若想繼續磨練實力，可以隨時打開單字圖鑑或複習小遊戲挑戰最高紀錄喔！',
      ],
    },
    monsterQuips: {
      castle_m1: {
        low: '喵嗚...在這裡只能安靜看 {{moon}} 和 {{star}}，不能說話喔！',
        high: '喵嗚...月光下只許安靜看著 {{moon}} 與 {{star}}，不准發出任何拼字聲音！',
      },
      castle_m2: {
        low: '沒有 {{music}}（音樂）的世界好安靜，我們不要開口了！',
        high: '把 {{music}} 與 {{magic}} 都消音吧！只要不開口，就永遠不會犯錯！',
      },
      castle_m3: {
        low: '想要拿走黃金 {{key}}（鑰匙），先通過我的考驗吧！',
        high: '想拿到通往王座的黃金 {{key}}？證明你是擁有勇氣與智慧的 {{knight}} 與 {{queen}} 夥伴吧！',
      },
    },
  },
};
