/* Browser harness: copy this file and its HTML into dist/static locally after build. */
const cases=[
 ['Paragraphs','<p>A</p><p>B</p>','A\nB'],
 ['Intentional blank line','<p>A</p><p></p><p>B</p>','A\n\nB'],
 ['Multiple intentional blank lines','<p>A</p><p></p><p></p><p>B</p>','A\n\n\nB'],
 ['Legacy DIVs','<div>A</div><div>B</div>','A\nB'],
 ['Legacy blank DIV','<div>A</div><div><br></div><div>B</div>','A\n\nB'],
 ['List containers','<ul><li><p>A</p></li><li><p>B</p></li></ul><p>C</p>','A\nB\nC'],
 ['Nested list','<ul><li><p>A</p><ul><li><p>B</p></li></ul></li><li><p>C</p></li></ul>','A\nB\nC'],
 ['Table cells','<table><tbody><tr><td><p>A</p></td><td><p>B</p></td></tr><tr><td>C</td><td>D</td></tr></tbody></table>','A\tB\nC\tD'],
 ['Hard breaks','<p>A<br>B</p><p>C</p>','A\nB\nC'],
 ['Whitespace in formatted HTML','<p>A</p>\n  <p>B</p>','A\nB'],
 ['Inline spacing','<p><strong>A</strong> <em>B</em></p>','A B'],
 ['Nonbreaking spaces','<p>A&nbsp;B</p>','A B'],
 ['Clinical comparisons','PA < 90\nB','PA < 90\nB'],
];
const results=document.querySelector('#results');
for(const [name,html,expected] of cases){const actual=DTRichText.text(html),p=document.createElement('p');p.textContent=(actual===expected?'PASS ':'FAIL ')+name+(actual===expected?'':` ${JSON.stringify({actual,expected})}`);results.append(p)}
DTRichText.create({element:document.querySelector('#editor'),content:'<p>Primeira linha</p><p>Segunda linha</p><p></p><p>Após linha vazia intencional</p>',label:'Editor para testar cópia'});
