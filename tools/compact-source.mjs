// Distribution only. Keep module headers, attribution blocks and every
// newline (including ASI boundaries). Never rewrite string or shader text.
// Stop at the first possible multiline token rather than parsing JS here.
const notice=/^\/\/[!/@#]|copyright|licen[cs]e|@preserve|SPDX|https?:|©|CC0|CC[- ]BY|OpenStreetMap|ODbL|出典/i;
export function compactSource(source) {
  const lines=source.split('\n');
  let started=false;
  for(let i=0;i<lines.length;i++){
    const line=lines[i].replace(/^[ \t]+/,'');
    if(!line)continue;
    if(/[\u2028\u2029]|\r(?!$)/.test(line))break;
    if(line.startsWith('//')){
      let end=i;
      while(end+1<lines.length && /^[ \t]*\/\//.test(lines[end+1]))end++;
      const block=lines.slice(i,end+1);
      if(block.some(t=>/[\u2028\u2029]|\r(?!$)/.test(t)))break;
      if(started&&!block.some(t=>notice.test(t.trimStart())))lines.fill('',i,end+1);
      i=end;
      continue;
    }
    started=true;
    if(line.includes('`')||line.includes('/*')||/\\\r?$/.test(line))break;
    lines[i]=line;
  }
  return lines.join('\n');
}
