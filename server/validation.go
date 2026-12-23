package server

import (
	"errors"
	"math"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"
)

// APIError 是可以直接返回给客户端的错误。
type APIError struct {
	Status  int
	Message string
}

func (e *APIError) Error() string {
	return e.Message
}

func apiError(status int, message string) error {
	return &APIError{Status: status, Message: message}
}

var (
	aspectPattern = regexp.MustCompile(`^[0-9]+(\.[0-9]+)?\s*/\s*[0-9]+(\.[0-9]+)?$`)
	uploadPattern = regexp.MustCompile(`^/uploads/[a-f0-9]{64}\.(jpg|png|webp|gif)$`)
)

func runeLen(s string) int {
	return utf8.RuneCountInString(s)
}

func checkMax(field, value string, max int) error {
	if runeLen(value) > max {
		return apiError(http.StatusBadRequest, field+"太长了（最多 "+strconv.Itoa(max)+" 个字）")
	}
	return nil
}

func validDate(value string) bool {
	if len(value) != 10 {
		return false
	}
	parsed, err := time.Parse("2006-01-02", value)
	return err == nil && parsed.Format("2006-01-02") == value
}

func validHTTPURL(value string) bool {
	parsed, err := url.Parse(value)
	if err != nil {
		return false
	}
	return (parsed.Scheme == "http" || parsed.Scheme == "https") && parsed.Host != ""
}

func validatePhotoSrc(src string) error {
	if strings.HasPrefix(src, "/uploads/") {
		if !uploadPattern.MatchString(src) {
			return errors.New("图片地址不正确，请重新上传")
		}
		return nil
	}
	if !validHTTPURL(src) {
		return errors.New("图片地址需要是 http(s) 链接或上传后的地址")
	}
	return nil
}

func normalizeBlock(block *Block) error {
	block.Type = strings.TrimSpace(block.Type)
	block.Text = strings.TrimSpace(block.Text)
	block.Cite = strings.TrimSpace(block.Cite)
	block.Src = strings.TrimSpace(block.Src)
	block.Alt = strings.TrimSpace(block.Alt)
	block.Caption = strings.TrimSpace(block.Caption)
	block.Aspect = strings.TrimSpace(block.Aspect)
	block.Title = strings.TrimSpace(block.Title)
	block.Artist = strings.TrimSpace(block.Artist)
	block.Note = strings.TrimSpace(block.Note)
	block.URL = strings.TrimSpace(block.URL)

	switch block.Type {
	case "text":
		if block.Text == "" {
			return errors.New("正文段落不能为空")
		}
		return checkMax("正文段落", block.Text, 20000)
	case "quote":
		if block.Text == "" {
			return errors.New("引语内容不能为空")
		}
		if err := checkMax("引语内容", block.Text, 20000); err != nil {
			return err
		}
		return checkMax("引语出处", block.Cite, 200)
	case "photo":
		if block.Src == "" {
			return errors.New("请上传照片或填写图片地址")
		}
		if err := checkMax("图片地址", block.Src, 2000); err != nil {
			return err
		}
		if err := validatePhotoSrc(block.Src); err != nil {
			return err
		}
		if err := checkMax("图片描述", block.Alt, 500); err != nil {
			return err
		}
		if err := checkMax("照片说明", block.Caption, 500); err != nil {
			return err
		}
		if block.Tilt != nil && (math.IsNaN(*block.Tilt) || math.IsInf(*block.Tilt, 0) || *block.Tilt < -30 || *block.Tilt > 30) {
			return errors.New("照片倾斜角度需要在 -30 到 30 之间")
		}
		if block.Aspect != "" && !aspectPattern.MatchString(block.Aspect) {
			return errors.New("照片裁切比例格式应类似 4 / 3")
		}
		return nil
	case "song":
		if block.Title == "" {
			return errors.New("歌曲名不能为空")
		}
		if err := checkMax("歌曲名", block.Title, 200); err != nil {
			return err
		}
		if err := checkMax("歌手名", block.Artist, 200); err != nil {
			return err
		}
		if err := checkMax("点歌说明", block.Note, 2000); err != nil {
			return err
		}
		if block.URL != "" {
			if err := checkMax("歌曲链接", block.URL, 2000); err != nil {
				return err
			}
			if !validHTTPURL(block.URL) {
				return errors.New("歌曲链接需要以 http:// 或 https:// 开头")
			}
		}
		return nil
	default:
		return errors.New("不支持的内容块类型")
	}
}

// normalizeBoxInput 修剪字段并做完整校验，校验通过后可直接写库。
func normalizeBoxInput(input *BoxInput) error {
	input.Recipient = strings.TrimSpace(input.Recipient)
	input.Sender = strings.TrimSpace(input.Sender)
	input.SealedAt = strings.TrimSpace(input.SealedAt)

	input.Cover.Kicker = strings.TrimSpace(input.Cover.Kicker)
	input.Cover.Title = strings.TrimSpace(input.Cover.Title)
	input.Cover.Lead = strings.TrimSpace(input.Cover.Lead)
	input.Cover.CTA = strings.TrimSpace(input.Cover.CTA)
	input.Cover.SealMark = strings.TrimSpace(input.Cover.SealMark)

	input.Box.Title = strings.TrimSpace(input.Box.Title)
	input.Box.Note = strings.TrimSpace(input.Box.Note)
	input.Closing.Title = strings.TrimSpace(input.Closing.Title)
	input.Closing.Text = strings.TrimSpace(input.Closing.Text)

	switch {
	case input.Recipient == "":
		return apiError(http.StatusBadRequest, "收礼人不能为空")
	case runeLen(input.Recipient) > 50:
		return apiError(http.StatusBadRequest, "收礼人名字太长了（最多 50 个字）")
	case input.Sender == "":
		return apiError(http.StatusBadRequest, "落款人不能为空")
	case runeLen(input.Sender) > 50:
		return apiError(http.StatusBadRequest, "落款人名字太长了（最多 50 个字）")
	case !validDate(input.SealedAt):
		return apiError(http.StatusBadRequest, "封匣日期格式应为 YYYY-MM-DD")
	case input.Cover.Kicker == "":
		return apiError(http.StatusBadRequest, "封面小标题不能为空")
	case input.Cover.Title == "":
		return apiError(http.StatusBadRequest, "封面大标题不能为空")
	case input.Cover.CTA == "":
		return apiError(http.StatusBadRequest, "封面提示语不能为空")
	case input.Cover.SealMark == "":
		return apiError(http.StatusBadRequest, "封面火漆印字不能为空")
	case input.Box.Title == "":
		return apiError(http.StatusBadRequest, "匣中页面标题不能为空")
	case input.Closing.Title == "":
		return apiError(http.StatusBadRequest, "收尾标题不能为空")
	}

	checks := []struct {
		field string
		value string
		max   int
	}{
		{"封面小标题", input.Cover.Kicker, 100},
		{"封面大标题", input.Cover.Title, 100},
		{"封面导语", input.Cover.Lead, 5000},
		{"封面提示语", input.Cover.CTA, 200},
		{"封面火漆印字", input.Cover.SealMark, 4},
		{"匣中标题", input.Box.Title, 100},
		{"匣中说明", input.Box.Note, 5000},
		{"收尾标题", input.Closing.Title, 100},
		{"收尾文字", input.Closing.Text, 5000},
	}
	for _, item := range checks {
		if err := checkMax(item.field, item.value, item.max); err != nil {
			return err
		}
	}

	if len(input.Letters) > 200 {
		return apiError(http.StatusBadRequest, "一个礼物盒最多放 200 封信")
	}
	if input.Letters == nil {
		input.Letters = []LetterInput{}
	}

	for i := range input.Letters {
		letter := &input.Letters[i]
		prefix := "第 " + strconv.Itoa(i+1) + " 封："
		letter.Seal = strings.TrimSpace(letter.Seal)
		letter.Label = strings.TrimSpace(letter.Label)
		letter.Title = strings.TrimSpace(letter.Title)
		letter.UnlockAt = strings.TrimSpace(letter.UnlockAt)
		letter.Signoff = strings.TrimSpace(letter.Signoff)

		switch {
		case letter.Seal == "":
			return apiError(http.StatusBadRequest, prefix+"火漆印字不能为空")
		case runeLen(letter.Seal) > 4:
			return apiError(http.StatusBadRequest, prefix+"火漆印字最多 4 个字")
		case letter.Title == "":
			return apiError(http.StatusBadRequest, prefix+"标题不能为空")
		case runeLen(letter.Title) > 100:
			return apiError(http.StatusBadRequest, prefix+"标题太长了（最多 100 个字）")
		case runeLen(letter.Label) > 40:
			return apiError(http.StatusBadRequest, prefix+"编号太长了（最多 40 个字）")
		case runeLen(letter.Signoff) > 50:
			return apiError(http.StatusBadRequest, prefix+"落款太长了（最多 50 个字）")
		case letter.UnlockAt != "" && !validDate(letter.UnlockAt):
			return apiError(http.StatusBadRequest, prefix+"启封日期格式应为 YYYY-MM-DD")
		}

		if letter.Blocks == nil {
			letter.Blocks = []Block{}
		}
		if len(letter.Blocks) > 200 {
			return apiError(http.StatusBadRequest, prefix+"内容块太多了（最多 200 个）")
		}
		for j := range letter.Blocks {
			if err := normalizeBlock(&letter.Blocks[j]); err != nil {
				return apiError(http.StatusBadRequest, prefix+"第 "+(strconv.Itoa(j+1))+" 个内容块："+err.Error())
			}
		}
	}
	return nil
}
