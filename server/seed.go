package server

import (
	"database/sql"
	"errors"
	"fmt"
	"io/fs"
)

func floatPointer(value float64) *float64 {
	return &value
}

func (s *Server) seedPhotoURL(name string) (string, error) {
	if s.seedPhotos == nil {
		return "", errors.New("内置示例图片不可用")
	}
	data, err := fs.ReadFile(s.seedPhotos, "content/photos/"+name)
	if err != nil {
		return "", fmt.Errorf("read seed photo %s: %w", name, err)
	}
	return saveUploadBytes(s.uploadsDir, data, ".jpg")
}

func (s *Server) seedIfNeeded() error {
	var seeded string
	err := s.db.QueryRow(`SELECT value FROM meta WHERE key = 'seeded'`).Scan(&seeded)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return err
	}
	if err == nil && seeded == "1" {
		return nil
	}

	if s.cfg.SeedDemo {
		var count int
		if err := s.db.QueryRow(`SELECT COUNT(*) FROM boxes`).Scan(&count); err != nil {
			return err
		}
		if count == 0 {
			input, err := s.demoBoxInput()
			if err != nil {
				return err
			}
			if err := normalizeBoxInput(&input); err != nil {
				return err
			}
			if _, _, err := insertBox(s.db, input, nowRFC3339()); err != nil {
				return err
			}
		}
	}
	_, err = s.db.Exec(`INSERT OR REPLACE INTO meta (key, value) VALUES ('seeded', '1')`)
	return err
}

func (s *Server) demoBoxInput() (BoxInput, error) {
	photos := map[string]string{}
	for _, name := range []string{
		"sparkler-hands.jpg",
		"bowl-hand.jpg",
		"tea-flowers.jpg",
		"sparkler-woman.jpg",
		"sunset-sea.jpg",
	} {
		url, err := s.seedPhotoURL(name)
		if err != nil {
			return BoxInput{}, err
		}
		photos[name] = url
	}

	text := func(value string) Block {
		return Block{Type: "text", Text: value}
	}
	quote := func(value string) Block {
		return Block{Type: "quote", Text: value}
	}
	song := func(title, artist, note, url string) Block {
		return Block{Type: "song", Title: title, Artist: artist, Note: note, URL: url}
	}

	return BoxInput{
		Recipient: "小满",
		Sender:    "阿澈",
		SealedAt:  "2026-12-20",
		Cover: Cover{
			Kicker:   "给小满的礼物盒",
			Title:    "见字如面",
			Lead:     "六封写给你的信，封在火漆底下。不用按顺序，挑一封顺眼的，慢慢拆。",
			CTA:      "按下信封上的火漆",
			SealMark: "启",
		},
		Box: BoxInfo{
			Title: "匣中六封",
			Note:  "前五封现在就能拆。最后一封封了口，要等到新年第一天。",
		},
		Closing: Closing{
			Title: "六封都拆完了",
			Text:  "信纸会旧，字还在。匣子先替你收着，明年再放新的进来。",
		},
		Letters: []LetterInput{
			{
				Seal:  "壹",
				Label: "第一封",
				Title: "那晚的仙女棒",
				Blocks: []Block{
					text("先说那晚的仙女棒。江边风很大，你的手冻得通红，还要逞强说一点都不冷。我把手套摘给你，你嫌丑，最后一人戴了一只。"),
					text("零点的钟声响起来的时候，你举着仙女棒转过来，火星落在我们脚边。我那时候就想，完了，这个人我大概会记很久。"),
					{
						Type:    "photo",
						Src:     photos["sparkler-hands.jpg"],
						Alt:     "夜里，两只手举着燃烧的仙女棒，火星四溅",
						Caption: "那晚的江边，仙女棒烧得比烟花还亮",
					},
					text("后来每次路过江边，我都会想起那一幕。你大概早忘了手套最后丢在哪，但我记得。"),
				},
			},
			{
				Seal:  "贰",
				Label: "第二封",
				Title: "一碗姜茶",
				Blocks: []Block{
					text("去年冬天你感冒，烧到三十八度五，整个人缩在沙发里，连最爱看的剧都嫌吵。我翻了半天厨房，只找出半块姜和一个柠檬。"),
					{
						Type:    "photo",
						Src:     photos["bowl-hand.jpg"],
						Alt:     "一只手端着白瓷碗，碗里泡着柠檬片和姜片",
						Caption: "姜切得厚薄不一，你说像土豆",
						Tilt:    floatPointer(1.4),
					},
					text("你端着碗笑了我半天，说我切个姜像在拆家，然后一口一口全喝完了。"),
					text("你总说我不太会照顾人。其实我在学，只是学得慢一点。"),
					song(
						"美好事物",
						"房东的猫",
						"那天下午一直放着的歌。你说听了想睡觉，结果真的睡着了。",
						"https://music.163.com/#/search/m/?s=%E7%BE%8E%E5%A5%BD%E4%BA%8B%E7%89%A9%20%E6%88%BF%E4%B8%9C%E7%9A%84%E7%8C%AB&type=1",
					),
				},
			},
			{
				Seal:  "叁",
				Label: "第三封",
				Title: "一个什么也没做的下午",
				Blocks: []Block{
					text("那是个普通的周日。没有计划，没有出门。你把阳台的小桌子擦了一遍，泡了一壶茶；回来的路上顺手买了三支黄玫瑰，插在玻璃瓶里，说看着高兴。"),
					{
						Type:    "photo",
						Src:     photos["tea-flowers.jpg"],
						Alt:     "玻璃茶壶和小茶杯放在桌上，旁边是一束黄色玫瑰",
						Caption: "茶凉了两次，我们谁也没去热",
						Tilt:    floatPointer(-1.6),
					},
					text("我们聊了很多没用的事：楼下那只橘猫到底有几户人家在喂，如果中了五百万要先辞职还是先去旅行，还有你小时候最怕走的那条巷子。"),
					quote("后来我才明白，所谓好日子，大多就是这样没什么可写的下午。"),
					text("所以这封信没什么正事。只是想告诉你，那样的下午，我每一个都喜欢。"),
				},
			},
			{
				Seal:  "肆",
				Label: "第四封",
				Title: "你总说自己不上镜",
				Blocks: []Block{
					text("你总说自己不上镜，拍照要躲。可你不知道，你低头点仙女棒的时候，旁边的人都在看你。"),
					{
						Type:    "photo",
						Src:     photos["sparkler-woman.jpg"],
						Alt:     "穿灰色毛衣的人低头看着手里的仙女棒，暮色是蓝灰色的",
						Caption: "我偷拍的。构图一般，但舍不得删",
						Tilt:    floatPointer(1.2),
						Aspect:  "1 / 1",
					},
					text("灰色毛衣的袖口长出来一截，你拿仙女棒的样子很认真，像在完成一件大事。"),
					text("手机里还存了很多这样的照片，大部分没给你看过，怕你让我删。等哪天你准备好了，我再一张一张给你。"),
					song(
						"给你一瓶魔法药水",
						"告五人",
						"你说这首歌的前奏一响，像汽水开盖。",
						"https://music.163.com/#/search/m/?s=%E7%BB%99%E4%BD%A0%E4%B8%80%E7%93%B6%E9%AD%94%E6%B3%95%E8%8D%AF%E6%B0%B4%20%E5%91%8A%E4%BA%94%E4%BA%BA&type=1",
					),
				},
			},
			{
				Seal:  "伍",
				Label: "第五封",
				Title: "压箱底的话",
				Blocks: []Block{
					text("前面四封都在讲过去的事。这一封想讲讲以后。"),
					text("我这个人嘴笨，当着你的面说不来这些。写信有个好处，写慢了，也就能想清楚了。"),
					text("谢谢你愿意和我过那些很普通的日子：一起挤早高峰，为晚饭吃什么纠结半小时，周末窝在沙发上各看各的手机。也谢谢你在我说错话、犯轴的时候，还愿意坐下来把话说完。"),
					quote("我不太会许诺很大的事，只能保证：以后的每一顿早饭，我都尽量爬起来陪你吃；你怕冷，我就先把被窝暖热；你生气的时候，我少顶嘴，先抱一下。"),
					text("三周年快乐，小满。"),
				},
			},
			{
				Seal:     "陆",
				Label:    "第六封",
				Title:    "新年第一天再拆",
				UnlockAt: "2027-01-01",
				Blocks: []Block{
					text("如果你是在元旦这天拆开这封的，那么，新年快乐。"),
					text("记不记得我们说过，每年第一天要去一个没去过的地方看日出？今年我把闹钟定在了五点，不许赖床。"),
					{
						Type:    "photo",
						Src:     photos["sunset-sea.jpg"],
						Alt:     "清晨的旷野笼罩着薄雾，天边染着粉色和金色的朝霞",
						Caption: "今年的第一场日出，留了一个位置给你",
						Tilt:    floatPointer(-1.1),
					},
					text("新的一年，愿你还是现在这样：爱笑，偶尔嘴硬，走路很快，但会记得回头等我。"),
					text("剩下的，见面说。"),
				},
			},
		},
	}, nil
}
