package server

import "time"

// Cover 是封面上的文案。
type Cover struct {
	Kicker   string `json:"kicker"`
	Title    string `json:"title"`
	Lead     string `json:"lead"`
	CTA      string `json:"cta"`
	SealMark string `json:"sealMark"`
}

// BoxInfo 是匣中页面的标题与说明。JSON 字段名沿用前端的 box。
type BoxInfo struct {
	Title string `json:"title"`
	Note  string `json:"note"`
}

// Closing 是所有信拆完后的收尾文案。
type Closing struct {
	Title string `json:"title"`
	Text  string `json:"text"`
}

// Block 是信纸上的一个内容块。不同 type 只使用对应字段。
type Block struct {
	Type    string   `json:"type"`
	Text    string   `json:"text,omitempty"`
	Cite    string   `json:"cite,omitempty"`
	Src     string   `json:"src,omitempty"`
	Alt     string   `json:"alt,omitempty"`
	Caption string   `json:"caption,omitempty"`
	Tilt    *float64 `json:"tilt,omitempty"`
	Aspect  string   `json:"aspect,omitempty"`
	Title   string   `json:"title,omitempty"`
	Artist  string   `json:"artist,omitempty"`
	Note    string   `json:"note,omitempty"`
	URL     string   `json:"url,omitempty"`
}

// LetterInput 是管理端保存信件时提交的内容。
type LetterInput struct {
	ID       int64   `json:"id"`
	Seal     string  `json:"seal"`
	Label    string  `json:"label"`
	Title    string  `json:"title"`
	UnlockAt string  `json:"unlockAt"`
	Signoff  string  `json:"signoff"`
	Blocks   []Block `json:"blocks"`
}

// BoxInput 是管理端新建或更新礼物盒时提交的内容。
type BoxInput struct {
	Recipient string        `json:"recipient"`
	Sender    string        `json:"sender"`
	SealedAt  string        `json:"sealedAt"`
	Cover     Cover         `json:"cover"`
	Box       BoxInfo       `json:"box"`
	Closing   Closing       `json:"closing"`
	Letters   []LetterInput `json:"letters"`
}

// AdminLetter 是管理端看到的信件，带服务端 id 与拆封时间。
type AdminLetter struct {
	ID       int64   `json:"id"`
	Seal     string  `json:"seal"`
	Label    string  `json:"label"`
	Title    string  `json:"title"`
	UnlockAt string  `json:"unlockAt"`
	Signoff  string  `json:"signoff"`
	Blocks   []Block `json:"blocks"`
	ReadAt   *string `json:"readAt"`
}

// AdminBox 是管理端拿到的完整礼物盒。
type AdminBox struct {
	ID            int64         `json:"id"`
	ShareToken    string        `json:"shareToken"`
	Recipient     string        `json:"recipient"`
	Sender        string        `json:"sender"`
	SealedAt      string        `json:"sealedAt"`
	Cover         Cover         `json:"cover"`
	Box           BoxInfo       `json:"box"`
	Closing       Closing       `json:"closing"`
	Letters       []AdminLetter `json:"letters"`
	VisitedAt     *string       `json:"visitedAt"`
	FirstViewedAt *string       `json:"firstViewedAt"`
	LastViewedAt  *string       `json:"lastViewedAt"`
	CreatedAt     string        `json:"createdAt"`
	UpdatedAt     string        `json:"updatedAt"`
}

// BoxSummary 是管理端列表里的一项。
type BoxSummary struct {
	ID            int64   `json:"id"`
	ShareToken    string  `json:"shareToken"`
	Recipient     string  `json:"recipient"`
	Sender        string  `json:"sender"`
	Title         string  `json:"title"`
	Kicker        string  `json:"kicker"`
	SealMark      string  `json:"sealMark"`
	SealedAt      string  `json:"sealedAt"`
	LetterCount   int     `json:"letterCount"`
	ReadCount     int     `json:"readCount"`
	VisitedAt     *string `json:"visitedAt"`
	FirstViewedAt *string `json:"firstViewedAt"`
	LastViewedAt  *string `json:"lastViewedAt"`
	CreatedAt     string  `json:"createdAt"`
	UpdatedAt     string  `json:"updatedAt"`
}

// PublicLetter 是收礼人看到的信件。未到启封日时 Blocks 为空数组。
type PublicLetter struct {
	ID       int64   `json:"id"`
	Seal     string  `json:"seal"`
	Label    string  `json:"label"`
	Title    string  `json:"title"`
	UnlockAt string  `json:"unlockAt"`
	Signoff  string  `json:"signoff"`
	Locked   bool    `json:"locked"`
	Blocks   []Block `json:"blocks"`
}

// PublicBox 是通过分享口令拿到的公开内容与阅读进度。
type PublicBox struct {
	Recipient string         `json:"recipient"`
	Sender    string         `json:"sender"`
	SealedAt  string         `json:"sealedAt"`
	Cover     Cover          `json:"cover"`
	Box       BoxInfo        `json:"box"`
	Closing   Closing        `json:"closing"`
	Letters   []PublicLetter `json:"letters"`
	OpenedIDs []int64        `json:"openedIds"`
	Visited   bool           `json:"visited"`
}

func nowRFC3339() string {
	return time.Now().UTC().Format(time.RFC3339)
}
