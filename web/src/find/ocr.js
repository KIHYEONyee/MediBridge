// 약 상자 사진 → 글자 (Tesseract.js, 무료 글자 인식)
// 사진은 휴대폰 밖으로 나가지 않고 브라우저 안에서 읽음. 읽은 글자만 서버로 보냄

let worker = null

// 글자 인식 도구는 크기가 커서, 사진을 처음 읽을 때 한 번만 불러옴
async function getWorker() {
  if (!worker) {
    const { createWorker } = await import('tesseract.js')
    // 성분 이름은 대부분 영어(라틴 문자)로 적혀 있어서 영어부터
    worker = await createWorker('eng')
  }
  return worker
}

export async function readText(photo) {
  const ocr = await getWorker()
  const { data } = await ocr.recognize(photo)
  return data.text
}
