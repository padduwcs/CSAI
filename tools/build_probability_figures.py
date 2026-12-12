"""Tái tạo hình/bảng của bài 6.1–6.4: python tools/build_probability_figures.py.

Chỉ thay vùng generated/number; phần lời giảng được viết trực tiếp trong HTML.
Số liệu chính xác dùng Fraction. Các hình ngẫu nhiên dùng seed 2212025.
"""
from pathlib import Path
from fractions import Fraction as F
from itertools import product
from html import escape
import math
import random
import re

ROOT = Path(__file__).resolve().parents[1]
SEED = 2212025
OBS = [0, 2, 2]
NEAR = [2, 1, 0]
EPS = F(1, 20)
COLORS = ['var(--accent)', 'var(--violet)', 'var(--ok)']


def near(a, b):
    return NEAR[abs(a-b)]


def weight(x):
    return math.prod(near(v, o) for v, o in zip(x, OBS)) * math.prod(near(a, b) for a, b in zip(x, x[1:]))


TRACK = {x: weight(x) for x in product(range(3), repeat=3)}
Z = sum(TRACK.values())
POS = [(x, w) for x, w in TRACK.items() if w]
MARG = [[F(sum(w for x, w in TRACK.items() if x[i] == v), Z) for v in range(3)] for i in range(3)]
ALARM = {(b, e, a): (EPS if b else 1-EPS)*(EPS if e else 1-EPS)*int(a == (b or e)) for b, e, a in product(range(2), repeat=3)}
MED = {}
for c, a, h, i in product(range(2), repeat=4):
    ph, pi = (F(9, 10) if c or a else F(1, 10)), (F(9, 10) if a else F(1, 10))
    MED[c, a, h, i] = (F(1, 10) if c else F(9, 10))*(F(1, 5) if a else F(4, 5))*(ph if h else 1-ph)*(pi if i else 1-pi)


def conditional(dist, query, evidence):
    rows = [(x, p) for x, p in dist.items() if evidence(x)]
    return sum(p for x, p in rows if query(x))/sum(p for x, p in rows)


PB = conditional(ALARM, lambda x: x[0] == 1, lambda x: x[2] == 1)
PC_H = conditional(MED, lambda x: x[0] == 1, lambda x: x[2] == 1)
PC_HI = conditional(MED, lambda x: x[0] == 1, lambda x: x[2] == x[3] == 1)


def fstr(x):
    x = F(x)
    return str(x.numerator) if x.denominator == 1 else f'{x.numerator}/{x.denominator}'


def pct(x):
    return f'{float(x)*100:.2f}'.rstrip('0').rstrip('.') + '%'


def tex(x):
    x = F(x)
    return str(x.numerator) if x.denominator == 1 else rf'\frac{{{x.numerator}}}{{{x.denominator}}}'


def table(headers, rows):
    return '<div class="tbl-wrap"><table class="tbl"><tr>' + ''.join(f'<th>{h}</th>' for h in headers) + '</tr>' + ''.join('<tr>'+''.join(f'<td>{c}</td>' for c in r)+'</tr>' for r in rows) + '</table></div>'


def t(x, y, s, cls='t-small', anchor='middle'):
    return f'<text x="{x}" y="{y}" text-anchor="{anchor}" class="{cls}">{escape(str(s))}</text>'


def line(x1, y1, x2, y2, cls='ln-ink', extra=''):
    return f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" class="{cls}" {extra}/>'


def node(x, y, label, cls='nd', sub=None):
    return f'<circle cx="{x}" cy="{y}" r="22" class="{cls}"/>' + t(x, y+5, label, 't-b') + (t(x, y+42, sub, 't-small t-muted') if sub else '')


def rect(x, y, w, h, label, cls='nd-soft'):
    radius=min(7,w/8,h/8)
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{radius}" class="{cls}"/>' + t(x+w/2, y+h/2+5, label, 't-small t-b')


def arrow(x1, y1, x2, y2):
    # Arrow head is a polygon, so no shared marker IDs in the combined chapter.
    a = math.atan2(y2-y1, x2-x1)
    p = [(x2, y2), (x2-9*math.cos(a)+4*math.sin(a), y2-9*math.sin(a)-4*math.cos(a)), (x2-9*math.cos(a)-4*math.sin(a), y2-9*math.sin(a)+4*math.cos(a))]
    return line(x1,y1,x2,y2) + '<polygon points="'+' '.join(f'{x:.2f},{y:.2f}' for x,y in p)+'" class="f-ink"/>'


def fig(body, caption, height=240, label='Minh họa', width=720):
    return f'<figure class="fig"><svg viewBox="0 0 {width} {height}" role="img" aria-label="{escape(label)}">{body}</svg><figcaption>{caption}</figcaption></figure>'


def dag(labels, edges, caption, height=225, annotations=()):
    body = ''
    for a,b in edges:
        x1,y1,_ = labels[a]; x2,y2,_ = labels[b]
        d = math.hypot(x2-x1,y2-y1)
        body += arrow(x1+(x2-x1)*24/d,y1+(y2-y1)*24/d,x2-(x2-x1)*25/d,y2-(y2-y1)*25/d)
    for x,y,lab in labels.values(): body += node(x,y,lab)
    for x,y,s in annotations: body += t(x,y,s,'t-small t-muted')
    return fig(body,caption,height,label=re.sub(r'<[^>]+>','',caption.split('.')[0]))


def track_graph():
    b=''
    for i,obs in enumerate(OBS):
        x=140+i*220
        b += line(x,65,x,155)+node(x,155,f'X{i+1}')+rect(x-17,48,34,34,f'o{i+1}')+t(x,29,f'đo {obs}','t-small t-ch')
        if i<2:
            b += line(x+22,155,x+198,155)+rect(x+93,138,34,34,f't{i+1}')
    return fig(b,'<b>Giữ nguyên factor graph của chương 5.</b> Các factor vẫn chấm cùng một quỹ đạo bằng cùng một trọng số. Điều mới là cách diễn giải cả tập trọng số thành một phân phối xác suất.',220,'Factor graph theo dõi vật thể')


def tracking_table():
    rows=[[str(x),w,rf'\({tex(F(w,Z))}\)',pct(F(w,Z))] for x,w in POS]
    rows.append([f'{len(TRACK)-len(POS)} phép gán còn lại',0,'0','0%'])
    return table(['Quỹ đạo x','Weight(x)','P(X = x)','Xấp xỉ'],rows)


def marginal_bars():
    b=''
    for i in range(3):
        x=30+i*240
        b+=t(x+105,24,f'X{i+1}','t-b')
        for v,p in enumerate(MARG[i]):
            y=60+v*49
            b+=t(x+12,y+14,v)+f'<rect x="{x+32}" y="{y}" width="{float(p)*140:.3f}" height="20" rx="3" style="fill:{COLORS[i]}"/>'+t(x+210,y+14,fstr(p),'t-small t-b','end')
    return fig(b,'<b>Lấy biên là cộng các khả năng cùng trả lời một câu hỏi.</b> Với X₂ = 1, có bốn quỹ đạo cùng trọng số 4, tổng là 16; với X₂ = 2, tổng chỉ là 10. Vì thế giá trị có xác suất biên lớn nhất khác với giá trị trong quỹ đạo tốt nhất.',205,'Ba phân phối biên của chuỗi theo dõi')


def ising():
    b=''
    for k,beta in enumerate([0,0.4,1.2]):
        rng=random.Random(SEED)
        grid=[[rng.choice([-1,1]) for _ in range(8)] for _ in range(6)]
        for _ in range(180):
            for r in range(6):
                for c in range(8):
                    s=sum(grid[rr][cc] for rr,cc in [(r-1,c),(r+1,c),(r,c-1),(r,c+1)] if 0<=rr<6 and 0<=cc<8)
                    grid[r][c]=1 if rng.random()<1/(1+math.exp(-2*beta*s)) else -1
        x0=26+k*240
        b+=t(x0+92,22,f'β = {beta}','t-b')
        for r in range(6):
            for c in range(8): b+=f'<rect x="{x0+c*23}" y="{42+r*23}" width="21" height="21" rx="2" style="fill:{"var(--accent)" if grid[r][c]==1 else "var(--surface-2)"};stroke:var(--line)"/>'
    return fig(b,'<b>Ba mẫu của mô hình Ising trên cùng một lưới.</b> Mỗi ảnh là một mẫu lấy bằng Gibbs sampling (mục 4); ô xanh là +1, ô nhạt là −1. β càng lớn, các vùng cùng spin càng rộng.',195,'Mẫu Ising ở ba mức độ liên kết')


def pixel():
    b=''
    coords=[(150,40,0),(75,115,1),(225,115,1),(150,190,1)]
    for x,y,v in coords: b+=line(150,115,x,y)+node(x,y,v)
    b+=node(150,115,'?','nd-acc')
    for j,v in enumerate([0,1]):
        vals=[2 if v==n else 1 for _,_,n in coords]
        w=math.prod(vals); y=80+j*65
        b+=t(355,y,f'v = {v}','t-b','start')+t(355,y+24,' · '.join(map(str,vals))+f' = {w}','t-small','start')
        b+=t(665,y+12,pct(F(w,10)),'t-b','end')
    return fig(b,'<b>Một pixel chịu “sức kéo” của bốn hàng xóm.</b> Ba hàng xóm mang giá trị 1 và một mang giá trị 0. Hai trọng số cục bộ là 2 và 8, nên xác suất lấy mẫu 0/1 lần lượt là 20%/80%. Không cần nhân các factor ở xa.',235,'Tính phân phối cập nhật một pixel')


def categorical():
    vals=[1,2,2]; total=sum(vals); b=''; x=60
    for i,w in enumerate(vals):
        width=600*w/total
        b+=f'<rect x="{x}" y="60" width="{width}" height="45" style="fill:{COLORS[i]};fill-opacity:.22;stroke:var(--line)"/>'+t(x+width/2,87,f'v = {i}: {pct(F(w,total))}','t-small t-b')
        b+=line(x,107,x,115)+t(x,137,f'{(x-60)/600:g}','t-small t-muted')
        x+=width
    b+=line(x,107,x,115)+t(x,137,1,'t-small t-muted')+t(360,28,'Trọng số 1, 2, 2 → chia đoạn [0, 1) theo tỉ lệ','t-b')
    return fig(b,'<b>Lấy mẫu bằng một số ngẫu nhiên đều u trong [0, 1).</b> Trọng số 1, 2, 2 chia đoạn thành ba khoảng dài 0.2, 0.4, 0.4; u rơi vào khoảng nào thì chọn giá trị của khoảng đó.',155,'Lấy mẫu từ trọng số một hai hai')


AUS={'WA':(65,100),'NT':(205,50),'SA':(260,160),'Q':(425,65),'NSW':(485,175),'V':(405,260),'T':(610,265)}
EDGES=[('WA','NT'),('WA','SA'),('NT','SA'),('NT','Q'),('SA','Q'),('SA','NSW'),('SA','V'),('Q','NSW'),('NSW','V')]


def australia(conditioned=False,blanket=False):
    b=''
    for a,c in EDGES:
        x,y=AUS[a]; u,v=AUS[c]
        if conditioned and (a in ['SA','Q'] or c in ['SA','Q']):
            if a in ['SA','Q'] and c in ['SA','Q']: continue
            n=c if a in ['SA','Q'] else a; other=a if n==c else c
            nx,ny=AUS[n]; ox,oy=AUS[other]; d=math.hypot(ox-nx,oy-ny)
            ex,ey=nx+(ox-nx)*48/d,ny+(oy-ny)*48/d
            b+=line(nx,ny,ex,ey)+rect(ex-9,ey-9,18,18,'','nd-acc')
        else:
            b+=line(x,y,u,v)+rect((x+u)/2-7,(y+v)/2-7,14,14,'','nd')
    for n,(x,y) in AUS.items():
        cl='nd-acc' if blanket and n in ['SA','NSW'] else 'nd'
        if conditioned and n in ['SA','Q']:
            b+=node(x,y,n,'nd-soft')+t(x,y+39,'đã cố định','t-small t-muted')
        else: b+=node(x,y,n,cl)
    cap=('<b>Cố định SA = G và Q = R.</b> Các cạnh chạm hai biến này trở thành factor một ngôi (ô vuông xanh), chứ không biến mất. Phần còn lại tách thành {WA, NT}, {NSW, V} và {T}.' if conditioned else '<b>Tasmania đứng riêng nên độc lập với toàn bộ đất liền.</b> Hai biến tô xanh SA, NSW bao quanh V: mọi đường từ V ra ngoài đều đi qua chúng. Phần Markov blanket bên dưới sẽ dùng lại hình này.')
    return fig(b,cap,310,'Đồ thị Úc sau conditioning' if conditioned else 'Markov blanket và thành phần độc lập')


def conditioning():
    vals=[[1,7],[3,2]]
    b=line(80,70,280,70)+node(80,70,'X₁')+node(280,70,'X₂')+rect(164,54,32,32,'f')
    b+=arrow(330,70,390,70)+node(455,70,'X₁')+line(477,70,580,70)+rect(580,54,32,32,'g')
    b+=t(180,125,'cố định X₂ = B','t-small t-muted')+t(550,125,'g(x₁) = f(x₁, B)','t-small t-b')
    return table(['x₁','f(x₁, R)','f(x₁, B)','g(x₁) sau khi cố định X₂ = B'],[[v,*vals[i],vals[i][1]] for i,v in enumerate(['R','B'])])+fig(b,'<b>Conditioning giữ một phần của hàm.</b> Thế B vào đầu vào thứ hai làm factor hai ngôi f thành factor một ngôi g. X₂ ra khỏi tập biến còn phải xét; ảnh hưởng của nó vẫn nằm trong g.',155,'Thế một giá trị vào factor')


def blocked():
    positions={(0,0):(80,120),(0,1):(360,45),(1,0):(360,195),(1,1):(640,120)}
    b=''
    for a,c in [((0,0),(0,1)),((0,0),(1,0)),((0,1),(1,1)),((1,0),(1,1))]:
        x,y=positions[a];u,v=positions[c];b+=line(x,y,u,v,'ln-ink','stroke-dasharray="5 5"')
    for x,(px,py) in positions.items():
        w=int(x[0]==x[1]);b+=rect(px-42,py-23,84,46,str(x),'nd-acc' if w else 'nd-soft')+t(px,py+44,f'Weight = {w}','t-small t-muted')
    return fig(b,'<b>Ràng buộc cứng có thể chặn đường đi của Gibbs.</b> Với factor [X₁ = X₂], hai phép gán có xác suất dương nằm tách nhau. Mọi đường đổi một biến phải qua một phép gán trọng số 0, nên một lần chạy không thể thăm cả hai phía.',265,'Hai thành phần hợp lệ không liên thông')


def star():
    # Hai factor có bảng hàng theo tâm R/G/B; cột theo lá R/G/B.
    fs=[[[3,1,1],[1,2,1],[1,1,1]],[[1,1,1],[3,1,1],[1,1,1]]]
    vals=[math.prod(max(f[v]) for f in fs) for v in range(3)]
    b=arrow(360,73,180,147)+arrow(360,73,540,147)
    b+=node(360,50,'X₁')+node(165,165,'X₂')+node(555,165,'X₃')
    b+=t(360,220,'Cố định tâm: hai lá chọn riêng, rồi nhân trọng số','t-b')
    b+=t(360,251,' · '.join(f'X₁ = {c} → {v}' for c,v in zip(['R','G','B'],vals)),'t-small')
    # Undirected factor graph: redraw the edges without arrows.
    b=b.replace(arrow(360,73,180,147),line(360,73,180,147)).replace(arrow(360,73,540,147),line(360,73,540,147))
    return fig(b,'<b>Thử giá trị của biến ngăn cách thay vì thử mọi tổ hợp.</b> Với bảng factor của mô phỏng bên dưới, ba màu của tâm cho trọng số tốt nhất lần lượt là 3, 6, 1, nên chọn tâm màu G. Với nhiều lá, sau khi cố định tâm, mỗi lá vẫn giải độc lập.',275,'Tách bài toán bằng cách cố định tâm')


def values():
    b=rect(10,35,210,56,'Giá trị muốn bảo vệ')+arrow(225,63,253,63)+rect(260,35,200,56,'Quyết định thiết kế')+arrow(465,63,493,63)+rect(500,35,210,56,'Tác động lên từng nhóm')
    b+=t(115,123,'đồng cảm · công bằng','t-small t-muted')+t(360,123,'tính năng · tiêu chí · mặc định','t-small t-muted')+t(605,123,'ý định có khớp tác động?','t-small t-muted')
    return fig(b,'<b>Giá trị đi vào hệ thống qua những lựa chọn cụ thể.</b> Kiểm tra không dừng ở điều người thiết kế muốn: còn phải nhìn người dùng hiểu tính năng ra sao và ai thực sự chịu lợi ích, gánh nặng.',150,'Từ giá trị đến thiết kế và tác động')


def weather():
    rows=[(0,0,F(20,100)),(0,1,F(8,100)),(1,0,F(70,100)),(1,1,F(2,100))]
    rain=sum(p for s,r,p in rows if r);sun=sum(p for s,r,p in rows if s);both=sum(p for s,r,p in rows if s and r)
    b=t(170,20,'R = 0','t-small')+t(300,20,'R = 1','t-small')
    for s,r,p in rows:
        x=110+130*r;y=36+65*s
        b+=rect(x,y,120,52,f'{float(p):.2f}','nd-acc' if r else 'nd-soft')
    b+=t(85,67,'S = 0','t-small','end')+t(85,132,'S = 1','t-small','end')
    b+=t(535,65,f'Biên: P(S = 1) = {float(sun):.2f}','t-small t-b')
    b+=t(535,124,f'Điều kiện: {float(both):.2f} / {float(rain):.2f} = {float(both/rain):.2f}','t-small t-b')
    return table(['Nắng S','Mưa R','P(S=s, R=r)','Khi biết R = 1'],[[s,r,f'{float(p):.2f}',f'{float(p/rain):.1f}' if r else 'loại'] for s,r,p in rows])+fig(b,'<b>Cùng một bảng, hai thao tác.</b> Lấy biên của S cộng ngang theo cả hai giá trị R. Biết R = 1 chỉ giữ cột xanh rồi chuẩn hóa trong cột đó. Ô S = 1, R = 1 được chia cho tổng cột, không chia cho tổng hàng.',175,'Lấy biên và điều kiện hóa bảng nắng mưa')


def alarm_graph():
    return dag({'B':(205,55,'B'),'E':(515,55,'E'),'A':(360,180,'A')},[('B','A'),('E','A')],'<b>Hai biến gốc cùng sinh một kết quả.</b> B: có trộm; E: có động đất; A: chuông kêu. Hai biến gốc được sinh độc lập. A bằng 1 khi ít nhất một trong B, E bằng 1.',240,[(205,20,'p(B = 1) = 0.05'),(515,20,'p(E = 1) = 0.05'),(360,225,'p(a | b, e) = [a = (b OR e)]')])


def alarm_table():
    return table(['b','e','a','p(b) · p(e) · p(a | b,e)'],[[*x,f'{float(p):.4f}'] for x,p in ALARM.items()])


def bars(labels, probs, caption):
    b=''
    for i,(lab,p) in enumerate(zip(labels,probs)):
        y=35+i*65
        b+=t(20,y+15,lab,'t-small','start')+f'<rect x="325" y="{y}" width="{float(p)*470:.3f}" height="24" rx="3" style="fill:{COLORS[i%3]}"/>'+t(690,y+17,pct(p),'t-small t-b','end')
    return fig(b,caption,len(labels)*65+30,'So sánh xác suất theo bằng chứng')


def medical_graph():
    return dag({'C':(200,50,'C'),'A':(490,50,'A'),'H':(270,180,'H'),'I':(560,180,'I')},[('C','H'),('A','H'),('A','I')],'<b>Ví dụ mô hình chẩn đoán giản lược.</b> Cảm lạnh C và dị ứng A đều có thể gây ho H; dị ứng còn có thể gây ngứa mắt I. Biết I giúp giải thích H qua A, làm mức tin vào C giảm.',235)


def bn_normalization():
    b=rect(25,40,210,60,'p(b) p(e) p(a | b,e)')+arrow(240,70,287,70)+rect(295,40,170,60,'cộng theo a → 1')+arrow(470,70,517,70)+rect(525,40,170,60,'cộng b, e → 1')
    b+=t(360,135,'Mỗi phân phối cục bộ cộng thành 1 khi giữ nguyên cha','t-small t-muted')
    return fig(b,'<b>Vì sao không cần tìm Z cho phân phối đồng thời ban đầu?</b> Cộng một biến lá trước làm phân phối cục bộ của nó biến thành 1. Lặp từ lá về gốc thì tổng cuối cùng bằng 1. Khi đã điều kiện hóa theo bằng chứng, vẫn cần chuẩn hóa phần còn lại.',160,'Chuẩn hóa cục bộ dẫn tới chuẩn hóa toàn mô hình')


def query():
    b=rect(15,45,215,65,'Bằng chứng: T = 1, A = 1','nd-ok')+rect(255,45,210,65,'Truy vấn: mưa R','nd-acc')+rect(490,45,215,65,'Lấy biên: nắng S')
    b+=t(360,151,'Lọc bằng chứng → cộng theo S → chuẩn hóa thành phân phối của R','t-small t-b')
    return fig(b,'<b>Ba vai trò chia toàn bộ các biến thành ba nhóm.</b> Ta biết bằng chứng, muốn phân phối của truy vấn, và cộng qua mọi khả năng của các biến còn lại. “Không hỏi S” không có nghĩa là bỏ ảnh hưởng của S.',175,'Bằng chứng truy vấn và biến được lấy biên')


def path():
    rng=random.Random(SEED); steps=['R']*8+['D']*2; rng.shuffle(steps)
    pts=[(45,45)]; x=y=0
    b=''
    for r in range(3): b+=line(45,45+r*58,685,45+r*58,'grid')
    for c in range(9): b+=line(45+c*78,45,45+c*78,161,'grid')
    for s in steps:
        x+=s=='R'; y+=s=='D'; pts.append((45+x*78,45+y*58))
    b+='<polyline points="'+' '.join(f'{x},{y}' for x,y in pts)+'" fill="none" class="ln-acc" style="stroke-width:3"/>'
    for i,(x,y) in enumerate(pts): b+=f'<circle cx="{x}" cy="{y}" r="5" class="f-acc"/>'
    b+=t(45,25,'X₀ = (0, 0)','t-small','start')+t(685,192,'X₁₀ = (8, 2)','t-small t-b','end')
    return fig(b,f'<b>Một quỹ đạo đi qua bằng chứng.</b> Sau 10 bước phải có đúng 8 bước sang phải và 2 bước xuống. Có {math.comb(10,2)} thứ tự như vậy; với α = 0.5, mỗi quỹ đạo có xác suất 1/{2**10} trước điều kiện hóa, và 1/{math.comb(10,2)} sau khi biết điểm cuối.',215,'Quỹ đạo của chương trình sinh khi biết điểm cuối')


def model_fig(kind):
    labs={}; edges=[]; notes=[]; cap=''; height=240
    if kind=='language':
        for i,s in enumerate(['Wreck','a','nice','beach']): labs[str(i)]=(110+i*165,85,f'W{i+1}'); notes.append((110+i*165,145,s))
        edges=[(str(i),str(i+1)) for i in range(3)]
        cap='<b>Mô hình Markov cho ngôn ngữ.</b> Từ trước ảnh hưởng phân phối của từ sau. Tích các phân phối cục bộ chấm xác suất cả câu; mô hình bậc cao hơn nhìn thêm các từ trước đó.';height=180
    elif kind in ['hmm','factorial']:
        for i in range(3):
            x=140+i*220
            labs[f'h{i}']=(x if kind=='hmm' else x-45,45,f'H{i+1}' if kind=='hmm' else f'H{i+1}ᵃ')
            labs[f'e{i}']=(x,190 if kind=='factorial' else 145,f'E{i+1}')
            edges.append((f'h{i}',f'e{i}'))
            if i: edges.append((f'h{i-1}',f'h{i}'))
            if kind=='factorial':
                labs[f'b{i}']=(x+45,115,f'H{i+1}ᵇ');edges.append((f'b{i}',f'e{i}'))
                if i: edges.append((f'b{i-1}',f'b{i}'))
        cap=('<b>HMM: trạng thái ẩn và bằng chứng.</b> Hₜ sinh từ Hₜ₋₁ rồi sinh Eₜ. Khi theo dõi, H là vị trí thật và E là số đo; khi nhận dạng tiếng nói, H có thể là âm vị hoặc từ và E là tín hiệu âm thanh.' if kind=='hmm' else '<b>Factorial HMM: hai chuỗi ẩn, một nguồn quan sát chung.</b> Hai vật di chuyển độc lập trước khi quan sát; Eₜ phụ thuộc vị trí của cả hai. Một tập vị trí quan sát được chưa cho biết vị trí nào thuộc vật nào.')
        height=240 if kind=='factorial' else 205
    elif kind=='naive':
        labs={'y':(360,45,'Y')}
        for i in range(4): labs[str(i)]=(110+i*165,160,f'W{i+1}');edges.append(('y',str(i)))
        cap='<b>Naive Bayes sinh nhãn trước, từ sau.</b> Các từ độc lập khi đã biết nhãn Y, dù nhìn chung chúng có thể phụ thuộc qua Y. Suy luận đảo chiều: biết các từ, hỏi nhãn.'
    elif kind=='lda':
        labs={'a':(360,35,'θ')}
        for i in range(3):
            x=140+i*220;labs[f'z{i}']=(x,120,f'Z{i+1}');labs[f'w{i}']=(x,210,f'W{i+1}');edges += [('a',f'z{i}'),(f'z{i}',f'w{i}')]
        cap='<b>LDA cho một tài liệu.</b> θ là phân phối chủ đề riêng của tài liệu; mỗi vị trí chọn chủ đề Zᵢ rồi chọn từ Wᵢ. θ nhận giá trị liên tục trên các phân phối chủ đề, không phải một nhãn duy nhất.';height=255
    elif kind=='diseases':
        for i in range(3): labs[f'd{i}']=(140+i*220,45,f'D{i+1}')
        for j in range(4):
            labs[f's{j}']=(100+j*170,180,f'S{j+1}')
            for i in range(3): edges.append((f'd{i}',f's{j}'))
        cap='<b>Nhiều bệnh cùng ảnh hưởng các triệu chứng.</b> Mô hình định nghĩa cách bệnh sinh triệu chứng; câu hỏi thường đi chiều ngược lại: từ những triệu chứng đã quan sát, phân phối của các bệnh là gì?'
    elif kind=='block':
        for i in range(3): labs[f'h{i}']=(140+i*220,45,f'H{i+1}')
        for j,(a,b) in enumerate([(0,1),(0,2),(1,2)]):
            labs[f'e{j}']=(140+j*220,185,f'E{a+1}{b+1}');edges.extend([(f'h{a}',f'e{j}'),(f'h{b}',f'e{j}')])
        cap='<b>Stochastic block model sinh cả một mạng.</b> Hᵢ là loại ẩn của người i; Eᵢⱼ cho biết có kết nối giữa i và j không. Đồ thị quan hệ xã hội là dữ liệu được sinh ra, khác với đồ thị phụ thuộc xác suất đang vẽ ở đây.'
    return dag(labs,edges,cap,height,notes)


def mn_bn():
    b=t(175,25,'Mạng Markov','t-b')+t(545,25,'Mạng Bayes','t-b')
    for off in [0,370]:
        b+=node(75+off,90,'H₁')+node(265+off,90,'H₂')+node(265+off,195,'E₂')
    b+=line(97,90,243,90)+rect(153,74,32,32,'t')+line(265,112,265,173)+rect(249,128,32,32,'o')
    b+=arrow(467,90,613,90)+arrow(635,114,635,170)
    b+=t(175,245,'factor: hợp nhau đến đâu?','t-small t-muted')+t(545,245,'phân phối: sinh ra thế nào?','t-small t-muted')
    return fig(b,'<b>Cùng một hiện tượng, hai cách thiết kế.</b> Bên trái là các factor trên vị trí và quan sát. Bên phải kể vị trí sau được sinh từ vị trí trước, rồi sinh số đo. Hình chỉ cho biết cái gì sinh ra cái gì; các con số nằm trong bảng xác suất của từng nút.',265,'Mạng Markov và mạng Bayes cho theo dõi vật thể')


def applications():
    b=''
    pairs=[('Chủ đề','Từ trong tài liệu'),('Cảnh, tư thế','Ảnh dựng từ cảnh'),('Bit gốc + kiểm tra','Thông điệp có nhiễu'),('Quan hệ gia đình','DNA quan sát')]
    for i,(a,c) in enumerate(pairs):
        y=18+i*63
        b+=rect(20,y,265,42,a)+arrow(290,y+21,365,y+21)+rect(375,y,325,42,c)
    return fig(b,'<b>Bốn ứng dụng cùng đi theo một hướng sinh.</b> Mô hình đi từ cấu trúc có ý nghĩa sang dữ liệu quan sát; suy luận thường đi ngược từ dữ liệu về cấu trúc. Mỗi ứng dụng cần những giả định và các phân phối phù hợp với lĩnh vực.',280,'Các ứng dụng mô hình sinh')


# ---------------- Bài 6.3: suy luận trong mạng Bayes ----------------

def track_matrix(size, kernel):
    """kernel[d]: xác suất lệch d ô về mỗi phía; phần rơi ra ngoài dồn vào đứng yên (như probability.js)."""
    rows=[]
    for a in range(size):
        row=[F(0)]*size
        for d in range(-(len(kernel)-1),len(kernel)):
            b,p=a+d,kernel[abs(d)]
            if 0<=b<size: row[b]+=p
            else: row[a]+=p
        rows.append(row)
    return rows


HALF_QUARTER=[F(1,2),F(1,4)]
TM=track_matrix(3,HALF_QUARTER)
PRIOR=[F(1,3)]*3


def forward_backward(obs, prior=PRIOR, T=TM, E=TM):
    n,dom=len(obs),range(len(prior))
    w=lambda i,a,b:(prior[b] if i==0 else T[a][b])*E[b][obs[i]]
    Fw=[[w(0,None,b) for b in dom]]
    for i in range(1,n): Fw.append([sum(Fw[i-1][a]*w(i,a,b) for a in dom) for b in dom])
    Bw=[None]*n; Bw[-1]=[F(1)]*len(prior)
    for i in range(n-2,-1,-1): Bw[i]=[sum(Bw[i+1][b]*w(i+1,a,b) for b in dom) for a in dom]
    Sw=[[f*b for f,b in zip(Fw[i],Bw[i])] for i in range(n)]
    z=sum(Fw[-1])
    filt=[[v/sum(r) for v in r] for r in Fw]
    smooth=[[v/z for v in r] for r in Sw]
    return dict(F=Fw,B=Bw,S=Sw,z=z,filt=filt,smooth=smooth,w=w)


FB=forward_backward(OBS)


def med_factor_graph():
    pos={'C':(110,95),'A':(330,95),'H':(150,225),'I':(370,225)}
    b=t(230,22,'Mạng Bayes','t-b')+t(560,22,'Factor graph tương ứng','t-b')
    for a,c in [('C','H'),('A','H'),('A','I')]:
        x1,y1=pos[a];x2,y2=pos[c];d=math.hypot(x2-x1,y2-y1)
        b+=arrow(x1+(x2-x1)*24/d,y1+(y2-y1)*24/d,x2-(x2-x1)*25/d,y2-(y2-y1)*25/d)
    for k,(x,y) in pos.items(): b+=node(x,y,k)
    ox=380
    fp={'C':(ox+60,95),'A':(ox+250,95),'H':(ox+60,230),'I':(ox+250,230)}
    fac=[('p(c)',(ox+60,47),['C']),('p(a)',(ox+250,47),['A']),('p(h | c, a)',(ox+155,165),['C','A','H']),('p(i | a)',(ox+305,165),['A','I'])]
    for lab,(x,y),vs in fac:
        for v in vs: b+=line(x,y,*fp[v])
    for k,(x,y) in fp.items(): b+=node(x,y,k)
    for lab,(x,y),vs in fac:
        w=max(34,len(lab)*7.2+12)
        b+=rect(x-w/2,y-13,w,26,lab,'nd-acc' if len(vs)==3 else 'nd')
    return fig(b,'<b>Mỗi phân phối cục bộ là đúng một factor.</b> Factor p(h | c, a) nối cả ba biến H, C, A cùng lúc; không tách thành một factor cho mỗi mũi tên. Tích các factor bên phải bằng phân phối đồng thời bên trái, với Z = 1.',275,'Mạng Bayes chẩn đoán và factor graph tương ứng')


def med_condition_table():
    rows=[];tot=F(0)
    for c,a in product(range(2),repeat=2):
        tot+=MED[c,a,1,1]
    for c,a in product(range(2),repeat=2):
        pc=F(1,10) if c else F(9,10); pa=F(1,5) if a else F(4,5)
        ph=F(9,10) if c or a else F(1,10); pi_=F(9,10) if a else F(1,10)
        w=MED[c,a,1,1]
        rows.append([c,a,f'{float(pc):g} · {float(pa):g} · {float(ph):g} · {float(pi_):g}',f'{float(w):.4f}',f'{float(w/tot):.4f}'])
    rows.append(['','','<b>Tổng = Z</b>',f'<b>{float(tot):.4f}</b>','1'])
    return table(['c','a','p(c) · p(a) · p(H=1 | c,a) · p(I=1 | a)','Trọng số','Chia cho Z'],rows)


def prune():
    pos={'C':(0,0),'A':(130,0),'H':(25,105),'I':(155,105)}
    cases=[('Biết H = 1, I = 1',{'H','I'},set(),'Còn C, A: Z = P(H=1, I=1)'),
           ('Biết H = 1, hỏi C',{'H'},{'I'},'I là lá chưa quan sát → bỏ'),
           ('Biết I = 1, hỏi C',{'I'},{'H','A','I'},'Bỏ lá H; C tách rời → p(c)')]
    b=''
    for k,(title,ev,gone,note) in enumerate(cases):
        ox,oy=55+k*240,70
        b+=t(ox+77,24,title,'t-small t-b')
        for a,c in [('C','H'),('A','H'),('A','I')]:
            x1,y1=pos[a];x2,y2=pos[c];d=math.hypot(x2-x1,y2-y1)
            faded=(a in gone or c in gone) and not (k==2 and a=='A' and c=='I')
            seg=arrow(ox+x1+(x2-x1)*24/d,oy+y1+(y2-y1)*24/d,ox+x2-(x2-x1)*25/d,oy+y2-(y2-y1)*25/d)
            if k==2 and (a,c)==('A','I'): seg=f'<g opacity=".35">{seg}</g>'
            elif faded: seg=f'<g opacity=".18">{seg}</g>'
            b+=seg
        for v,(x,y) in pos.items():
            cls='nd-ok' if v in ev else ('nd-acc' if v=='C' and k else 'nd')
            n_=node(ox+x,oy+y,v,cls)
            if v in gone and not (k==2 and v in ('A','I')): n_=f'<g opacity=".25">{n_}</g>'
            elif k==2 and v in ('A','I'): n_=f'<g opacity=".45">{n_}</g>'
            b+=n_
        b+=t(ox+77,232,note,'t-small t-muted')
    return fig(b,'<b>Ba lần thu gọn trước khi tính.</b> Nút xanh lá là bằng chứng, nút xanh dương là truy vấn, nút mờ được bỏ. Ở trường hợp cuối, sau khi bỏ lá H, C không còn nối với A, I; phần {A, I} chỉ còn đóng góp một hằng số.',250,'Bỏ lá chưa quan sát và thành phần rời')


def hmm_tables():
    def cell(x): return rf'\({tex(x)}\)' if x else '0'
    rows=[[f'{a}',*[cell(TM[a][b]) for b in range(3)]] for a in range(3)]
    return table(['Hiện tại → sau','0','1','2'],rows)


def fs_bars():
    b=''
    for i in range(3):
        x0=25+i*235
        b+=t(x0+100,22,f'H{i+1}','t-b')
        for v in range(3):
            y=45+v*58
            b+=t(x0+8,y+22,v,'t-small')
            for k,(row,cls) in enumerate([(FB['filt'],'var(--chance)'),(FB['smooth'],'var(--accent)')]):
                p=row[i][v]
                b+=f'<rect x="{x0+24}" y="{y+k*20}" width="{float(p)*130:.3f}" height="16" rx="2" style="fill:{cls}"/>'+t(x0+200,y+k*20+13,fstr(p),'t-small t-b','end')
    b+=f'<rect x="200" y="225" width="14" height="12" style="fill:var(--chance)"/>'+t(220,235,'lọc: chỉ dùng số đo tới thời điểm i','t-small','start')
    b+=f'<rect x="200" y="245" width="14" height="12" style="fill:var(--accent)"/>'+t(220,255,'làm mượt: dùng cả ba số đo','t-small','start')
    f1,s1=FB['filt'][0],FB['smooth'][0]
    return fig(b,f'<b>Bằng chứng tương lai có thể lật ngược niềm tin.</b> Chỉ biết E₁ = 0 thì H₁ = 0 có xác suất {fstr(f1[0])}. Biết thêm hai số đo 2 phía sau, vật khó đi từ 0 tới gần 2 trong hai bước, nên H₁ = 1 vượt lên {fstr(s1[1])}. Ở H₃ hai cột trùng nhau vì không còn số đo nào phía sau.',270,'Lọc và làm mượt cho ba vị trí')


def lattice():
    X=[200,390,580];Y=[55,135,215];b=''
    sx,ex=60,690
    W=FB['w']
    for b_ in range(3):
        wt=W(0,None,b_); cls='ln-ink' if wt else 'ln-faint'
        b+=line(sx+26,135,X[0]-40,Y[b_],cls,'' if wt else 'stroke-dasharray="4 4"')
    for i in range(1,3):
        for a in range(3):
            for c in range(3):
                wt=W(i,a,c)
                b+=line(X[i-1]+40,Y[a],X[i]-40,Y[c],'ln-ink' if wt else 'ln-faint','' if wt else 'stroke-dasharray="4 4"')
    for a in range(3): b+=line(X[2]+40,Y[a],ex-26,135,'ln-ink')
    b+=rect(sx-26,120,52,30,'start','nd-soft')+rect(ex-26,120,52,30,'end','nd-soft')
    for i in range(3):
        b+=t(X[i],22,f'H{i+1} (đo E{i+1} = {OBS[i]})','t-small t-b')
        for v in range(3): b+=rect(X[i]-40,Y[v]-15,80,30,f'H{i+1} = {v}','nd' if FB['S'][i][v] else 'nd-soft')
    return fig(b,'<b>Lưới (lattice) của HMM ba bước.</b> Mỗi đường từ start tới end chọn một giá trị cho H₁, H₂, H₃, tức một phép gán. Cạnh nét đứt có trọng số 0: vật không nhảy hai ô trong một bước, và số đo không lệch quá một ô so với vị trí thật. Trọng số của một đường là tích trọng số các cạnh trên đường đó.',255,'Lưới forward-backward')


def edge_weights():
    rows=[]
    for a in range(3):
        rows.append([a,*[rf'\(\tfrac{{{TM[a][c].numerator}}}{{{TM[a][c].denominator}}}\cdot\tfrac{{{TM[c][2].numerator}}}{{{TM[c][2].denominator}}}=\dfrac{{{(TM[a][c]*TM[c][2]).numerator}}}{{{(TM[a][c]*TM[c][2]).denominator}}}\)' if TM[a][c]*TM[c][2] else '0' for c in range(3)]])
    return table(['Từ Hᵢ₋₁ = a ↓ / tới Hᵢ = b →','b = 0','b = 1','b = 2'],rows)


def fb_table():
    rows=[]
    for i in range(3):
        for v in range(3):
            def cell(x, over=None):
                if not x: return '0'
                if over: return rf'\(\dfrac{{{x*over}}}{{{over}}}\)'
                x=F(x); return str(x.numerator) if x.denominator==1 else rf'\(\dfrac{{{x.numerator}}}{{{x.denominator}}}\)'
            rows.append([f'H{i+1} = {v}',cell(FB['F'][i][v],3072 if i==2 else None),cell(FB['B'][i][v]),cell(FB['S'][i][v],3072),cell(FB['smooth'][i][v])])
    return table(['Nút','Fᵢ(h)','Bᵢ(h)','Sᵢ(h) = F · B','P(Hᵢ = h | E)'],rows)


def pf_step():
    olds=[(0,1),(1,2)];new=[1,2]
    w=[TM[h][2] for h in new];wn=[x/sum(w) for x in w]
    cols=[('① Hạt cũ ≈ P(H₁, H₂ | E₁, E₂)',[f'H₁={a}, H₂={c}' for a,c in olds]),
          ('② Đề xuất H₃ ~ p(h₃ | h₂)',[f'H₁={a}, H₂={c}, H₃={h}' for (a,c),h in zip(olds,new)]),
          ('③ Trọng số p(E₃ = 2 | h₃)',[f'trọng số {fstr(x)} → {fstr(y)}' for x,y in zip(w,wn)]),
          ('④ Lấy mẫu lại 2 hạt',['H₃ = 2 (hạt thứ hai)','H₃ = 2 (hạt thứ hai)'])]
    b=''
    for k,(title,items) in enumerate(cols):
        x=8+k*180
        b+=t(x+84,24,title,'t-small t-b')
        for j,s in enumerate(items):
            b+=rect(x,50+j*58,168,40,s,'nd-acc' if k==3 or (k==2 and j==1) else 'nd')
        if k<3: b+=arrow(x+170,100,x+186,100)
    return fig(b,f'<b>Một vòng particle filtering với hai hạt.</b> Hai hạt đề xuất H₃ theo phép chuyển (ở đây lần lấy mẫu cho 1 và 2). Số đo E₃ = 2 cho trọng số {fstr(w[0])} và {fstr(w[1])}; chuẩn hóa được {fstr(wn[0])} và {fstr(wn[1])}. Lấy mẫu lại hai lần theo tỉ lệ ấy; lần này cả hai lần đều trúng hạt thứ hai, nhưng kết quả khác vẫn có thể xảy ra.',180,'Đề xuất, gán trọng số và lấy mẫu lại')


def beam_vs_sample():
    n,K=20,6
    wts=[math.exp(-((i-9.5)/7)**2) for i in range(n)]
    tot=sum(wts);probs=[w/tot for w in wts]
    top=sorted(range(n),key=lambda i:-wts[i])[:K]
    rng=random.Random(SEED);samp=[]
    for _ in range(K):
        u=rng.random();c=0
        for i,p in enumerate(probs):
            c+=p
            if u<c: samp.append(i);break
    b=''
    rowsY=[('Trọng số (đậm = lớn)',40,None),(f'Beam: {K} ô trọng số lớn nhất',110,top),(f'Lấy mẫu {K} hạt theo trọng số',180,samp)]
    for lab,y,sel in rowsY:
        b+=t(10,y-10,lab,'t-small t-b','start')
        for i in range(n):
            x=10+i*35
            op=0.15+0.85*wts[i]
            b+=f'<rect x="{x}" y="{y}" width="31" height="26" rx="3" style="fill:var(--accent);fill-opacity:{op:.3f}"/>' if sel is None else f'<rect x="{x}" y="{y}" width="31" height="26" rx="3" class="nd-soft"/>'
            if sel is not None and i in sel:
                b+=f'<circle cx="{x+15.5}" cy="{y+13}" r="7" class="f-ch"/>'+(t(x+15.5,y+44,f'×{sel.count(i)}','t-small t-b') if sel.count(i)>1 else '')
    spread=max(samp)-min(samp)
    return fig(b,f'<b>Phân phối gần đều thì beam dồn hạt vào giữa.</b> {K} ô có trọng số lớn nhất nằm sát nhau, bỏ trống hai bên dù hai bên vẫn còn xác suất đáng kể. {K} hạt lấy mẫu (seed cố định) trải trên khoảng rộng {spread} ô, phản ánh độ bất định tốt hơn.',245,'Beam search so với lấy mẫu')


# ---------------- Bài 6.4: học tham số ----------------

RATINGS=[1,3,4,4,4,4,4,5,5,5]
GR=[('d',4),('d',4),('d',5),('c',1),('c',5)]
GRR=[('d',4,5),('d',4,4),('d',5,3),('c',1,2),('c',5,4)]


def count_norm(items, values, lam=0):
    c={v:lam+sum(1 for x in items if x==v) for v in values}
    tot=sum(c.values())
    return c,{v:F(c[v])/tot for v in values}


def rating_bars():
    c,p=count_norm(RATINGS,range(1,6))
    b=''
    for k,r in enumerate(range(1,6)):
        x=95+k*120
        h=c[r]*30
        b+=f'<rect x="{x}" y="{185-h}" width="70" height="{h}" rx="3" class="f-acc" style="fill-opacity:.8"/>'+t(x+35,205,f'r = {r}','t-small t-b')
        b+=t(x+35,180-h,f'{c[r]} lần → {fstr(p[r])}','t-small')
    b+=line(80,185,700,185,'ln-thin')
    return fig(b,f'<b>Đếm rồi chuẩn hóa.</b> Mười điểm đánh giá: mỗi cột là số lần xuất hiện; chia cho tổng {len(RATINGS)} được ước lượng p(r). Điểm 2 không xuất hiện lần nào nên được ước lượng xác suất 0.',220,'Đếm điểm đánh giá')


def gr_tables():
    cg,pg=count_norm([g for g,_ in GR],['d','c'])
    rows_g=[[g,cg[g],fstr(pg[g])] for g in ['d','c']]
    rows_r=[]
    for g in ['d','c']:
        sub=[r for gg,r in GR if gg==g]
        for r in sorted(set(sub)):
            rows_r.append([g,r,sub.count(r),fstr(F(sub.count(r),len(sub)))])
    return table(['g','count_G(g)','p_G(g)'],rows_g)+table(['g','r','count_R(g, r)','p_R(r | g)'],rows_r)


def shared_tables():
    rows=[]
    for g in ['d','c']:
        r1=[r for gg,r,_ in GRR if gg==g];r2=[r for gg,_,r in GRR if gg==g];both=r1+r2
        for r in sorted(set(both)):
            sep1=fstr(F(r1.count(r),len(r1))) if r in r1 else '0'
            sep2=fstr(F(r2.count(r),len(r2))) if r in r2 else '0'
            rows.append([g,r,sep1,sep2,f'{both.count(r)} → {fstr(F(both.count(r),len(both)))}'])
    return table(['g','r','p_R₁(r | g) riêng','p_R₂(r | g) riêng','Dùng chung: đếm → p_R(r | g)'],rows)


def sharing_fig():
    b=node(360,45,'G')
    for x,lab in [(200,'R₁'),(520,'R₂')]:
        d=math.hypot(x-360,135-45)
        b+=arrow(360+(x-360)*24/d,45+90*24/d,x-(x-360)*25/d,135-90*25/d)+node(x,135,lab)
    b+=rect(300,200,120,34,'bảng p_R','nd-acc')
    b+=line(330,200,215,155,'ln-acc','stroke-dasharray="5 4"')+line(390,200,505,155,'ln-acc','stroke-dasharray="5 4"')
    b+=t(168,140,'Jim','t-small t-muted','end')+t(552,140,'Martha','t-small t-muted','start')
    return fig(b,'<b>Một bảng có thể “cấp điện” cho nhiều biến.</b> Khi dùng chung tham số, R₁ và R₂ cùng đọc bảng p_R. Lúc học, mỗi lần xuất hiện của R₁ hay R₂ đều ghi thêm số đếm vào cùng một bảng.',250,'Dùng chung một bảng phân phối')


def likelihood_curve():
    W,H,x0,y0=640,170,60,200
    f=lambda p:p**3*(1-p)**2
    pts=[(x0+p/200*W,y0-f(p/200)/f(0.6)*H) for p in range(201)]
    b=line(x0,y0,x0+W,y0,'ln-thin')+line(x0,y0,x0,y0-H-10,'ln-thin')
    b+='<polyline points="'+' '.join(f'{x:.1f},{y:.1f}' for x,y in pts)+'" fill="none" class="ln-acc" style="stroke-width:2.5"/>'
    xm=x0+0.6*W
    b+=line(xm,y0,xm,y0-H,'ln-dash')+t(xm,y0-H-8,'p = 3/5 cho likelihood lớn nhất','t-small t-b')
    for p in [0,0.2,0.4,0.6,0.8,1]: b+=t(x0+p*W,y0+18,f'{p:g}','t-small t-muted')
    b+=t(x0+W/2,y0+40,'p = p_G(d)','t-small')
    return fig(b,'<b>Likelihood của dữ liệu thể loại theo tham số p.</b> Ba phim d và hai phim c cho likelihood p³(1 − p)². Đường cong đạt đỉnh đúng tại tỉ lệ đếm được 3/5; đây là vì sao “đếm rồi chuẩn hóa” chính là ước lượng hợp lý cực đại.',250,'Đường likelihood của một tham số')


def laplace_tables():
    cg,pg=count_norm([g for g,_ in GR],['d','c'],1)
    rows_g=[[g,f'1 + {cg[g]-1}',fstr(pg[g])] for g in ['d','c']]
    rows_r=[]
    for g in ['d','c']:
        sub=[r for gg,r in GR if gg==g]
        c,p=count_norm(sub,range(1,6),1)
        rows_r.append([g,*[f'{fstr(p[r])}' for r in range(1,6)]])
    return table(['g','count_G(g) với λ = 1','p_G(g)'],rows_g)+table(['g','p_R(1 | g)','p_R(2 | g)','p_R(3 | g)','p_R(4 | g)','p_R(5 | g)'],rows_r)


def lambda_curve():
    W,H,x0,y0,N=600,150,70,190,30
    b=line(x0,y0,x0+W,y0,'ln-thin')+line(x0,y0,x0,y0-H-8,'ln-thin')
    for lam,cls,dy in [(0,'ln-ink',0),(1,'ln-acc',0),(5,'ln-ch',0)]:
        pts=[(x0+(n-1)/(N-1)*W,y0-(n+lam)/(n+2*lam)*H) for n in range(1,N+1)]
        b+='<polyline points="'+' '.join(f'{x:.1f},{y:.1f}' for x,y in pts)+f'" fill="none" class="{cls}" style="stroke-width:2.2"/>'
        lx=x0+4/(N-1)*W;ly=y0-(5+lam)/(5+2*lam)*H
        b+=t(lx+6,ly-7 if lam==0 else ly+17,f'λ = {lam}','t-small t-b','start')
    for p in [0,0.5,1]: b+=t(x0-8,y0-p*H+4,f'{p:g}','t-small t-muted','end')
    for n in [1,10,20,30]: b+=t(x0+(n-1)/(N-1)*W,y0+18,n,'t-small t-muted')
    b+=t(x0+W/2,y0+38,'số phim đã thấy (tất cả đều là d)','t-small')
    lam5=F(1+5,1+10)
    return fig(b,f'<b>Dữ liệu càng nhiều, λ càng ít ảnh hưởng.</b> Nếu n phim đều là d, ước lượng là (n + λ)/(n + 2λ). Không làm mượt thì ngay từ phim đầu tiên đã khẳng định p(d) = 1. Với λ = 5, một phim chỉ cho {fstr(lam5)}; khi n lớn, cả ba đường cùng tiến về 1.',245,'Ảnh hưởng của lambda theo lượng dữ liệu')


EM_DATA=[(2,2),(1,2)]
EM_INIT={'pG':{'c':F(1,2),'d':F(1,2)},'pR':{'c':{1:F(2,5),2:F(3,5)},'d':{1:F(3,5),2:F(2,5)}}}


def em_one_step():
    th=EM_INIT;rows=[];q={}
    for ex in EM_DATA:
        joint={g:th['pG'][g]*th['pR'][g][ex[0]]*th['pR'][g][ex[1]] for g in 'cd'}
        tot=sum(joint.values())
        for g in 'cd':
            q[ex,g]=joint[g]/tot
            rows.append([str(ex),g,f'{float(th["pG"][g]):g} · {float(th["pR"][g][ex[0]]):g} · {float(th["pR"][g][ex[1]]):g} = {float(joint[g]):.2f}',f'{float(q[ex,g]):.2f}'])
    cg={g:sum(q[ex,g] for ex in EM_DATA) for g in 'cd'};tg=sum(cg.values())
    cr={(g,r):sum(q[ex,g]*ex.count(r) for ex in EM_DATA) for g in 'cd' for r in (1,2)}
    mrows=[[g,'(p_G)',' + '.join(f'{float(q[ex,g]):.2f}' for ex in EM_DATA)+f' = {float(cg[g]):.2f}',f'{float(cg[g]/tg):.2f}'] for g in 'cd']
    for g in 'cd':
        tr=cr[g,1]+cr[g,2]
        for r in (1,2):
            parts=[f'{float(q[ex,g]):.2f}' for ex in EM_DATA for k in range(ex.count(r))]
            mrows.append([g,r,' + '.join(parts)+(f' = {float(cr[g,r]):.2f}' if len(parts)>1 else ''),f'{float(cr[g,r]/tr):.2f}'])
    EM_ONE.update(q=q,pG={g:cg[g]/tg for g in 'cd'},pR={(g,r):cr[g,r]/(cr[g,1]+cr[g,2]) for g in 'cd' for r in (1,2)})
    return table(['(r₁, r₂)','g','p_G(g) · p_R(r₁ | g) · p_R(r₂ | g)','q(g)'],rows),table(['g','r','Số đếm (có trọng số)','Tham số mới'],mrows)


EM_ONE={}
EM_E,EM_M=em_one_step()


def cipher_hmm():
    plain='hello';key={'h':'x','e':'q','l':'m','o':'b'}
    b=''
    for i,ch in enumerate(plain):
        x=110+i*125
        b+=node(x,60,'?','nd')+t(x,32,f'H{i+1}','t-small t-muted')+node(x,175,key[ch].upper(),'nd-ok')+t(x,218,f'E{i+1}','t-small t-muted')
        b+=arrow(x,84,x,151)
        if i: b+=arrow(x-101,60,x-24,60)
    b+=t(360,250,'p_trans học sẵn từ văn bản tiếng Anh · p_emit (bảng thay thế) học bằng EM','t-small t-b')
    return fig(b,'<b>Giải mã thay thế như một HMM.</b> Chữ gốc H là ẩn, chữ mã E là quan sát. Phép chuyển giữa các chữ gốc mô tả tiếng Anh trông thế nào; phép phát (emission) là bảng thay thế cần tìm. Ở đây năm chữ mã X Q M M B ứng với chữ gốc chưa biết.',265,'HMM cho giải mã thay thế')


EM_MOVIES=[(4,5),(4,4),(5,3),(1,2),(5,4)]
EM_INITS={'lech':([0.5,0.5],[[0.3,0.25,0.2,0.15,0.1],[0.1,0.15,0.2,0.25,0.3]]),'doi':([0.5,0.5],[[0.2]*5,[0.2]*5])}


def em_run(init, iters=10, data=EM_MOVIES):
    pG,pR=[list(init[0]),[list(r) for r in init[1]]]
    lls=[]
    for _ in range(iters+1):
        rows=[]
        for ex in data:
            joint=[pG[g]*math.prod(pR[g][r-1] for r in ex) for g in range(2)]
            rows.append((ex,[j/sum(joint) for j in joint],sum(joint)))
        lls.append(sum(math.log(l) for _,_,l in rows))
        cg=[sum(q[g] for _,q,_ in rows) for g in range(2)]
        cr=[[sum(q[g]*ex.count(r) for ex,q,_ in rows) for r in range(1,6)] for g in range(2)]
        pG=[c/sum(cg) for c in cg]; pR=[[c/sum(row) for c in row] for row in cr]
    return lls,pG,pR,rows


EM_LECH=em_run(EM_INITS['lech'])
EM_DOI=em_run(EM_INITS['doi'])


# ---------------- Hình bổ sung (bài 6.3, 6.4) ----------------

def hmm_track():
    """Quy luật di chuyển: ở yên 1/2, sang bên 1/4; phần rơi ra ngoài dồn vào ở yên."""
    b=''
    for a in range(3):
        ox=12+a*238
        b+=t(ox+107,22,f'Xuất phát từ ô {a}','t-small t-b')
        for k,v in enumerate([-1,0,1,2,3]):
            x=ox+k*43;real=0<=v<=2
            if not real and abs(v-a)!=1: continue
            if real:
                b+=f'<rect x="{x}" y="150" width="38" height="30" rx="5" class="{"nd-acc" if v==a else "nd"}"/>'+t(x+19,170,v,'t-small t-b')
                p=TM[a][v]
                if p:
                    h=float(p)*120
                    b+=f'<rect x="{x+6}" y="{145-h:.1f}" width="26" height="{h:.1f}" rx="2" style="fill:var(--accent);fill-opacity:.8"/>'+t(x+19,f'{140-h:.1f}',fstr(p),'t-small t-b')
            else:
                b+=f'<rect x="{x}" y="150" width="38" height="30" rx="5" class="ln-dash"/>'+t(x+19,170,'ngoài','t-small t-muted')
                h=float(HALF_QUARTER[1])*120
                b+=f'<rect x="{x+6}" y="{145-h:.1f}" width="26" height="{h:.1f}" rx="2" class="ln-dash"/>'+t(x+19,f'{140-h:.1f}',fstr(HALF_QUARTER[1]),'t-small t-muted')
                sx=ox+(a+1)*43+19;gx=x+19
                b+=f'<path d="M{gx},183 Q{(gx+sx)/2},214 {sx+(6 if sx<gx else -6)},184" class="ln-dash"/>'+f'<polygon points="{sx},182 {sx+(9 if sx<gx else -9)},186 {sx+(5 if sx<gx else -5)},193" class="f-muted"/>'
                b+=t(ox+107,236,'phần rơi ra ngoài dồn vào ở yên','t-small t-muted')
    assert TM[0][0]==F(3,4) and TM[1][1]==F(1,2)
    return fig(b,'<b>Quy luật di chuyển trên đường ray ba ô.</b> Cột là xác suất vật ở mỗi ô sau một bước; ô viền xanh là ô xuất phát. Từ ô giữa: ở yên 1/2, sang mỗi bên 1/4. Từ ô mép, bước sang ô không tồn tại (nét đứt) có xác suất 1/4; phần đó được dồn vào việc ở yên, nên ở yên thành 3/4. Bảng phát số đo có đúng hình dạng này, với “ô sau” đổi thành “số đo”.',248,'Quy luật di chuyển của HMM ba vị trí')


def filter_prune():
    def chain(ox,cols,ev,query,faded,title,notes):
        s=t(ox+170,22,title,'t-small t-b')
        xs=[ox+60+k*110 for k in range(cols)]
        for k,x in enumerate(xs):
            g=lambda body,name: f'<g opacity=".22">{body}</g>' if name in faded else body
            if k<cols-1: s+=g(arrow(x+24,70,xs[k+1]-25,70),f'H{k+2}')
            s+=g(arrow(x,94,x,136),f'E{k+1}')
            s+=g(node(x,70,f'H{k+1}','nd-acc' if f'H{k+1}'==query else 'nd'),f'H{k+1}')
            s+=g(node(x,160,f'E{k+1}','nd-ok' if f'E{k+1}' in ev else 'nd'),f'E{k+1}')
        for k,n in enumerate(notes): s+=t(ox+170,212+k*20,n,'t-small t-muted')
        return s
    b=chain(0,3,{'E1','E2'},'H2',{'E3','H3'},'Hỏi lọc: P(H₂ | E₁, E₂)',['① E₃ là lá chưa quan sát → bỏ','② giờ H₃ thành lá chưa quan sát → bỏ'])
    b+=arrow(352,115,392,115)
    b+=chain(390,2,{'E1','E2'},'H2',set(),'Còn lại: HMM hai bước',['P(H₂ | E₁, E₂) là câu hỏi làm mượt','tại thời điểm cuối của chuỗi này'])
    return fig(b,'<b>Lọc là làm mượt trên một HMM ngắn hơn.</b> Nút xanh lá là số đo đã có, nút xanh dương là biến được hỏi. Số đo tương lai E₃ chưa có nên bị bỏ, kéo theo H₃. Chuỗi còn lại kết thúc ở H₂, nên một thuật toán làm mượt trả lời được cả câu hỏi lọc.',262,'Câu hỏi lọc quy về làm mượt')


def fb_combine():
    X=[200,390,580];Y=[55,135,215];sx,ex=60,690;W=FB['w'];i0,v0=1,2;b=''
    inc={a for a in range(3) if W(0,None,a) and W(1,a,v0)}
    out={c for c in range(3) if W(2,v0,c)}
    def seg(x1,y1,x2,y2,hl): return line(x1,y1,x2,y2,hl or 'ln-faint')
    for a in range(3):
        if W(0,None,a): b+=seg(sx+26,135,X[0]-40,Y[a],'ln-ch' if a in inc else None)
    for i in range(1,3):
        for a in range(3):
            for c in range(3):
                if not W(i,a,c): continue
                hl='ln-ch' if (i==1 and c==v0 and a in inc) else 'ln-acc' if (i==2 and a==v0) else None
                b+=seg(X[i-1]+40,Y[a],X[i]-40,Y[c],hl)
    for c in range(3): b+=seg(X[2]+40,Y[c],ex-26,135,'ln-acc' if c in out else None)
    b+=rect(sx-26,120,52,30,'start','nd-soft')+rect(ex-26,120,52,30,'end','nd-soft')
    for i in range(3):
        b+=t(X[i],22,f'H{i+1}','t-small t-b')
        for v in range(3): b+=rect(X[i]-40,Y[v]-15,80,30,f'H{i+1} = {v}','nd-violet' if (i,v)==(i0,v0) else ('nd' if FB['S'][i][v] else 'nd-soft'))
    f,bb,sv=FB['F'][i0][v0],FB['B'][i0][v0],FB['S'][i0][v0]
    b+=t(X[1]-48,Y[v0]+36,f'F₂(2) = {fstr(f)}','t-small t-b t-ch','end')+t(X[1]+48,Y[v0]+36,f'B₂(2) = {fstr(bb)}','t-small t-b t-acc','start')
    b+=t(375,276,f'S₂(2) = F · B = {fstr(f)} · {fstr(bb)} = {sv.numerator*(3072//sv.denominator)}/3072  →  chia cho {fstr(FB["z"]*3072)}/3072 được {fstr(FB["smooth"][i0][v0])}','t-small t-b')
    assert f*bb==sv and FB['smooth'][i0][v0]==F(6,11)
    return fig(b,f'<b>Ghép đường vào và đường ra tại một nút.</b> Các cạnh màu cam tạo thành mọi đường từ start tới H₂ = 2, tổng trọng số là F₂(2). Các cạnh xanh dương tạo thành mọi đường từ H₂ = 2 tới end, tổng là B₂(2). Ở đây có một đường vào (qua H₁ = 1) và hai đường ra. Mỗi đường vào nối được với mỗi đường ra, nên tổng trọng số các đường qua nút là tích F · B. Chia cho tổng trọng số mọi đường được P(H₂ = 2 | E) = {fstr(FB["smooth"][i0][v0])}.',292,'Ghép F và B tại một nút của lưới')


def count_split():
    b=t(360,20,'Dữ liệu: (g, r)','t-small t-b')
    for k,(g,r) in enumerate(GR): b+=rect(190+k*70,30,60,26,f'({g}, {r})','nd-violet' if g=='d' else 'nd-ch')
    for row,(g,name,cls) in enumerate([('d','chính kịch','nd-violet'),('c','hài','nd-ch')]):
        y=110+row*110;sub=[r for gg,r in GR if gg==g]
        b+=t(30,y-26,f'g = {g} ({name}): {len(sub)} phim','t-small t-b','start')
        for k,r in enumerate(sub): b+=rect(30+k*58,y-12,52,24,f'r = {r}',cls)
        b+=arrow(218,y,262,y)+t(240,y-8,f'÷ {len(sub)}','t-small t-b')
        for r in range(1,6):
            x=290+(r-1)*82;p=F(sub.count(r),len(sub));h=float(p)*62
            b+=line(x,y+22,x+62,y+22,'ln-thin')+t(x+31,y+38,f'r = {r}','t-small t-muted')
            if p: b+=f'<rect x="{x+12}" y="{y+22-h:.1f}" width="38" height="{h:.1f}" rx="2" style="fill:var(--accent);fill-opacity:.8"/>'+t(x+31,f'{y+16-h:.1f}',fstr(p),'t-small t-b')
            else: b+=t(x+31,y+16,'0','t-small t-muted')
    return fig(b,'<b>Mỗi hàng của bảng p_R(r | g) được học riêng.</b> Tách năm ví dụ theo thể loại. Trong mỗi nhóm, đếm từng điểm rồi chia cho số phim của nhóm: nhóm d chia cho 3, nhóm c chia cho 2. Những điểm chưa xuất hiện trong nhóm được ước lượng bằng 0; mục 5 sẽ sửa chuyện này.',272,'Đếm và chuẩn hóa theo từng hàng')


def laplace_bars():
    sub=[r for g,r in GR if g=='c'];b=''
    for k,lam in enumerate([0,1]):
        ox=20+k*360;c,p=count_norm(sub,range(1,6),lam);tot=sum(c.values())
        b+=t(ox+160,22,'Không làm mượt' if lam==0 else f'λ = {lam}: thêm {lam} số đếm ảo vào mọi ô','t-small t-b')
        for r in range(1,6):
            x=ox+12+(r-1)*62
            for j in range(c[r]):
                real=j>=lam
                b+=f'<rect x="{x+8}" y="{120-(j+1)*28}" width="42" height="24" rx="3" '+('style="fill:var(--chance);fill-opacity:.8"/>' if real else 'class="nd-soft" style="stroke-dasharray:4 3"/>')
            b+=line(x,124,x+58,124,'ln-thin')+t(x+29,140,f'r = {r}','t-small t-muted')
            b+=t(x+29,f'{112-c[r]*28:.0f}',fstr(p[r]) if p[r] else '0','t-small t-b' if p[r] else 't-small t-muted')
        b+=t(ox+160,168,f'mẫu số = {tot}','t-small t-muted')
    assert count_norm(sub,range(1,6),1)[1][2]==F(1,7)
    return fig(b,'<b>Laplace smoothing là thêm số đếm ảo.</b> Hàng c có hai phim hài, chấm 1 và 5 sao. Bên trái chỉ có số đếm thật (ô đặc), nên điểm 2, 3, 4 có xác suất 0. Bên phải, mỗi điểm được thêm một số đếm ảo (ô nhạt viền đứt) trước khi chuẩn hóa: mẫu số thành 2 + 5 = 7, và mọi điểm đều có xác suất dương.',182,'Số đếm ảo của Laplace smoothing')


def em_cycle():
    b=''
    for ox,title,top,bot,left,right in [(0,'EM (mục này)','E-step: suy luận ra q(h)','M-step: đếm có trọng số','tham số θ','q(h) cho từng ví dụ'),
                                        (370,'K-means (bài 1.3)','gán mỗi điểm vào cụm gần nhất','đặt lại tâm cụm','tâm các cụm','cụm của từng điểm')]:
        b+=t(ox+175,22,title,'t-b')
        b+=rect(ox+20,88,120,40,left,'nd-acc')+rect(ox+210,88,130,40,right,'nd-violet' if ox==0 else 'nd')
        b+=f'<path d="M{ox+80},86 Q{ox+175},30 {ox+268},84" class="ln-ink"/>'+f'<polygon points="{ox+275},88 {ox+262},84 {ox+270},76" class="f-ink"/>'
        b+=f'<path d="M{ox+275},130 Q{ox+175},186 {ox+86},132" class="ln-ink"/>'+f'<polygon points="{ox+79},128 {ox+92},132 {ox+84},140" class="f-ink"/>'
        b+=t(ox+175,52,top,'t-small t-b')+t(ox+175,176,bot,'t-small t-b')
    b+=t(360,212,'EM gán mềm: mỗi ví dụ chia theo xác suất q(h)  ·  K-means gán cứng: mỗi điểm thuộc đúng một cụm','t-small t-muted')
    return fig(b,'<b>EM và K-means là cùng một vòng lặp.</b> Biết tham số thì đoán được phần ẩn; biết phần ẩn thì đếm được tham số. Cả hai thuật toán bắt đầu từ một tham số đoán, rồi luân phiên hai bước. Khác biệt duy nhất là EM giữ lại độ không chắc chắn về phần ẩn dưới dạng phân phối q(h).',226,'Vòng lặp EM so với K-means')


def em_soft():
    q=EM_ONE['q'];b=t(95,20,'Ví dụ thiếu G','t-small t-b')+t(360,20,'E-step: chép thành ví dụ đầy đủ, trọng số q(g)','t-small t-b')
    for k,ex in enumerate(EM_DATA):
        y=50+k*96
        b+=rect(40,y+22,110,30,f'(?, {ex[0]}, {ex[1]})','nd-soft')
        for j,g in enumerate('cd'):
            yy=y+j*40;w=float(q[ex,g])*260
            b+=arrow(152,y+37,228,yy+15)
            b+=rect(232,yy,96,30,f'({g}, {ex[0]}, {ex[1]})','nd-ch' if g=='c' else 'nd-violet')
            b+=f'<rect x="340" y="{yy+6}" width="{w:.1f}" height="18" rx="3" style="fill:var({"--chance" if g=="c" else "--violet"});fill-opacity:.75"/>'+t(346+w,yy+20,f'q({g}) = {float(q[ex,g]):.2f}','t-small t-b','start')
    return fig(b,'<b>E-step biến mỗi ví dụ thiếu thành hai ví dụ đầy đủ có trọng số.</b> Với tham số khởi tạo, phim (2, 2) giống phim hài hơn nên bản c nặng 0.69, bản d nặng 0.31; phim (1, 2) không nghiêng về bên nào nên mỗi bản nặng 0.50. M-step đếm các bản chép này như dữ liệu đầy đủ ở mục 2, chỉ thay mỗi lần đếm 1 bằng trọng số q.',250,'E-step chia ví dụ theo trọng số')


FIGURES={
    'track-graph':track_graph(), 'tracking-table':tracking_table(), 'marginal-bars':marginal_bars(),
    'ising':ising(), 'pixel':pixel(), 'categorical':categorical(), 'aus-blanket':australia(blanket=True),
    'aus-conditioned':australia(conditioned=True), 'conditioning-table':conditioning(), 'star':star(),
    'values':values(), 'weather':weather(), 'alarm-graph':alarm_graph(), 'alarm-table':alarm_table(), 'gibbs-blocked':blocked(),
    'alarm-bars':bars(['Chưa biết gì','Biết A = 1','Biết A = 1, E = 1'],[EPS,PB,EPS],f'<b>Bằng chứng đổi niềm tin, không đổi nguyên nhân ngoài đời.</b> Báo động làm xác suất có trộm tăng từ {pct(EPS)} lên khoảng {pct(PB)}; biết thêm động đất đưa nó về {pct(EPS)} trong mô hình OR này.'),
    'medical-graph':medical_graph(),
    'medical-bars':bars(['Biết ho H = 1','Biết ho và ngứa mắt'],[PC_H,PC_HI],f'<b>Explaining away qua một biến trung gian.</b> Ho làm xác suất cảm lạnh thành khoảng {pct(PC_H)}; biết thêm ngứa mắt làm nó giảm còn khoảng {pct(PC_HI)}, vì dị ứng trở thành lời giải thích có sức nặng hơn.'),
    'bn-normalization':bn_normalization(), 'query':query(), 'path':path(),
    'mn-bn':mn_bn(), 'bn-applications':applications(),
}
for kind in ['language','hmm','factorial','naive','lda','diseases','block']: FIGURES[kind]=model_fig(kind)
FIGURES.update({
    'med-fg':med_factor_graph(), 'med-cond-table':med_condition_table(), 'prune':prune(), 'hmm-tables':hmm_tables(),
    'fs-bars':fs_bars(), 'lattice':lattice(), 'edge-weights':edge_weights(), 'fb-table':fb_table(), 'pf-step':pf_step(),
    'beam-vs-sample':beam_vs_sample(),
    'rating-bars':rating_bars(), 'gr-tables':gr_tables(), 'sharing':sharing_fig(), 'shared-tables':shared_tables(),
    'likelihood-curve':likelihood_curve(), 'laplace-tables':laplace_tables(), 'lambda-curve':lambda_curve(),
    'em-estep':EM_E, 'em-mstep':EM_M, 'cipher-hmm':cipher_hmm(),
    'hmm-track':hmm_track(), 'filter-prune':filter_prune(), 'fb-combine':fb_combine(),
    'count-split':count_split(), 'laplace-bars':laplace_bars(), 'em-cycle':em_cycle(), 'em-soft':em_soft(),
})

NUMBERS={
    'z':rf'\(Z={Z}\)',
    'best-prob':rf'\(P(X=(1,2,2))={tex(F(8,Z))}\approx {pct(F(8,Z))}\)',
    'x1':rf'\(P(X_1=1)={tex(MARG[0][1])}\approx {pct(MARG[0][1])}\)',
    'x2':rf'\(P(X_2=1)={tex(MARG[1][1])}\approx {pct(MARG[1][1])}\)',
    'alarm':rf'\(\epsilon={tex(EPS)},\quad \frac{{1}}{{2-\epsilon}}={tex(PB)}\approx {pct(PB)}\)',
    'medical':rf'\(P(C=1\mid H=1)={tex(PC_H)}\approx {pct(PC_H)},\quad P(C=1\mid H=1,I=1)={tex(PC_HI)}\approx {pct(PC_HI)}\)',
}
MED_Z=sum(MED[c,a,1,1] for c in range(2) for a in range(2))
F1,F2_=FB['F'][0],FB['F'][1]
NUMBERS.update({
    'med-z':rf'\(Z=P(H=1,I=1)={float(MED_Z):.4f}\)',
    'med-post':rf'\(P(C=1\mid H=1,I=1)=\frac{{{float(MED[1,0,1,1]):.4f}+{float(MED[1,1,1,1]):.4f}}}{{{float(MED_Z):.4f}}}={tex(PC_HI)}\approx {pct(PC_HI)}\)',
    'f1':rf'\(F_1=\big({tex(F1[0])},\ {tex(F1[1])},\ 0\big)\)',
    'f2':rf'\[F_2(1)={tex(F1[0])}\cdot{tex(TM[0][1])}\cdot{tex(TM[1][2])}+{tex(F1[1])}\cdot{tex(TM[1][1])}\cdot{tex(TM[1][2])}+0\cdot{tex(TM[2][1])}\cdot{tex(TM[1][2])}={tex(F2_[1])}.\]',
    'fb-z':rf'\(P(E_1=0,E_2=2,E_3=2)=\textstyle\sum_h F_3(h)={tex(FB["z"])}\)',
    'h2':rf'\(P(H_2=2\mid E_1=0,E_2=2)={tex(FB["filt"][1][2])}\), còn \(P(H_2=2\mid E_1=0,E_2=2,E_3=2)={tex(FB["smooth"][1][2])}\)',
    'em-new':rf'\(p_G(\text{{c}})={tex(EM_ONE["pG"]["c"])}\approx {float(EM_ONE["pG"]["c"]):.2f}\), \(p_R(2\mid\text{{c}})={tex(EM_ONE["pR"]["c",2])}\approx {float(EM_ONE["pR"]["c",2]):.2f}\)',
    'em-ll':rf'\(\log P\) tăng từ \({EM_LECH[0][0]:.2f}\) lên \({EM_LECH[0][-1]:.2f}\)',
    'em-sym':rf'\({EM_DOI[0][-1]:.2f}\)',
})
NUMBERS={key:value.replace('%',r'\%') for key,value in NUMBERS.items()}


def build():
    assert Z==26 and len(POS)==6 and MARG[0][1]==F(9,13) and MARG[1][1]==F(8,13)
    assert sum(ALARM.values())==sum(MED.values())==1
    assert PB==F(20,39) and PC_H==F(5,18) and PC_HI==F(13,98)
    assert all(sum(row)==1 for row in TM) and FB['z']==F(55,3072)
    assert all(sum(FB['S'][i])==FB['z'] for i in range(3)), 'Mọi cột của lưới phải cho cùng tổng'
    assert FB['smooth'][0]==[F(3,11),F(8,11),0] and FB['filt'][1]==[0,F(5,8),F(3,8)]
    assert EM_ONE['pG']['c']==F(31,52) and EM_ONE['pR']['c',2]==F(49,62)
    assert all(b>=a-1e-12 for a,b in zip(EM_LECH[0],EM_LECH[0][1:])), 'EM không được làm giảm log-likelihood'
    assert [round(q[0]) for _,q,_ in EM_LECH[3]]==[0,0,0,1,0], 'EM tách riêng phim (1, 2)'
    used=set()
    for name in ['mn-1-markov-gibbs.html','bn-1-mo-hinh-lap-trinh.html','bn-2-suy-luan-hmm.html','bn-3-hoc-tham-so-em.html']:
        p=ROOT/name
        s=p.read_text(encoding='utf-8')
        def replace(m):
            key=m[1];used.add(key)
            return f'<!-- generated:{key} -->\n{FIGURES[key]}\n<!-- /generated:{key} -->'
        s=re.sub(r'<!-- generated:([\w-]+) -->.*?<!-- /generated:\1 -->',replace,s,flags=re.S)
        s=re.sub(r'<!-- number:([\w-]+) -->.*?<!-- /number:\1 -->',lambda m:f'<!-- number:{m[1]} -->{NUMBERS[m[1]]}<!-- /number:{m[1]} -->',s,flags=re.S)
        p.write_text(s,encoding='utf-8',newline='\n')
    missing=set(FIGURES)-used
    if missing: raise ValueError(f'Hình chưa có trong bài: {missing}')
    print(f'Generated {len(used)} figures/tables; exact probability checks: OK.')


if __name__=='__main__': build()
