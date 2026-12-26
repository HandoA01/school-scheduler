import * as XLSX from 'xlsx';

// 엑셀·한셀에서 저장한 .xlsx를 모두 읽는다.
// 한셀 .xlsx는 글자 서식에 한셀 전용 태그(<hs:size> 등)를 넣는데, xlsx 라이브러리가 이걸 만나면 시트 이름만 읽고
// 내용은 버린다. 그럴 때만 압축을 풀어 그 태그를 지운 뒤 다시 읽는다.
export function readWorkbook(buf: ArrayBuffer, opts: XLSX.ParsingOptions = {}): XLSX.WorkBook {
  const wb = XLSX.read(buf, { ...opts, type: 'array' });
  if (wb.SheetNames.length === 0 || wb.SheetNames.some(n => wb.Sheets[n])) return wb;
  const zip = XLSX.CFB.read(new Uint8Array(buf), { type: 'array' });
  const dec = new TextDecoder(), enc = new TextEncoder();
  for (const f of zip.FileIndex) {
    if (f.type !== 2 || !/\.(xml|rels)$/.test(f.name)) continue;
    const s = dec.decode(f.content);
    const t = s.replace(/<\/?hs:[^>]*>/g, '');
    if (t !== s) f.content = enc.encode(t);
  }
  return XLSX.read(XLSX.CFB.write(zip, { fileType: 'zip', type: 'array' }), { ...opts, type: 'array' });
}

// 한셀 고유 형식(.cell)은 읽을 수 없어서 고를 때 바로 안내한다
export const CELL_FILE_MESSAGE = '한셀 파일(.cell)은 열 수 없어요.\n한셀에서 [다른 이름으로 저장] → 파일 형식을 "Excel 통합 문서(.xlsx)"로 바꿔 저장한 뒤 다시 올려 주세요.';
export const isCellFile = (name: string) => /\.cell$/i.test(name);
