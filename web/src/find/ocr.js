// 약 상자 사진 → 글자 (Tesseract.js, 무료 글자 인식)
// 사진은 휴대폰 밖으로 나가지 않고 브라우저 안에서 읽음. 읽은 글자만 서버로 보냄

// 언어마다 글자를 읽는 일꾼(worker)을 하나씩 만들어 두고 다시 씀
const workers = {}

// 글자 인식 도구는 크기가 커서, 그 언어 사진을 처음 읽을 때 한 번만 불러옴
async function getWorker(lang) {
  if (!workers[lang]) {
    const { createWorker } = await import('tesseract.js')
    workers[lang] = await createWorker(lang)
  }
  return workers[lang]
}

// lang: 'eng' 외국 약 상자 (성분 이름이 대부분 영어), 'kor' 한국 약 상자
export async function readText(photo, lang = 'eng') {
  const ocr = await getWorker(lang)
  const { data } = await ocr.recognize(photo)
  return data.text
}
