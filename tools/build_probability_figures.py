"""Tái tạo hình/bảng của bài 6.1–6.2: python tools/build_probability_figures.py.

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
    return fig(b,'<b>Ba mẫu của mô hình Ising trên cùng một lưới.</b> Hình được sinh bằng Gibbs với seed cố định; màu xanh là +1, màu nhạt là −1. β lớn khuyến khích những vùng cùng spin. Đây là các mẫu minh họa, không phải chứng minh về chuyển pha trên hệ vô hạn.',195,'Mẫu Ising ở ba mức độ liên kết')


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
    return fig(b,'<b>Lấy mẫu bằng một số ngẫu nhiên đều u trong [0, 1).</b> u rơi vào khoảng nào thì chọn giá trị của khoảng đó. Ví dụ minh họa thao tác bốc mẫu này dùng trọng số 1, 2, 2 của slide; các trọng số trong chuỗi theo dõi được tính riêng từ factor của chuỗi.',155,'Lấy mẫu từ trọng số một hai hai')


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
    cap=('<b>Cố định SA = G và Q = R.</b> Các cạnh chạm hai biến này trở thành factor một ngôi (ô vuông xanh), chứ không biến mất. Phần còn lại tách thành {WA, NT}, {NSW, V} và {T}.' if conditioned else '<b>Markov blanket của V là {SA, NSW}.</b> Mọi đường từ V ra ngoài đều đi qua hai biến tô xanh. Tasmania đứng riêng nên độc lập với toàn bộ đất liền.')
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
    return fig(b,'<b>Thử giá trị của biến ngăn cách thay vì thử mọi tổ hợp.</b> Bảng factor dùng trong mô phỏng cho ba trọng số tốt nhất là 3, 6, 1; chọn tâm màu G cho trọng số 6. Với nhiều lá, sau khi cố định tâm, mỗi lá vẫn giải độc lập.',275,'Tách bài toán bằng cách cố định tâm')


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
    return fig(b,'<b>Cùng một hiện tượng, hai cách thiết kế.</b> Bên trái là các factor trên vị trí và quan sát. Bên phải kể vị trí sau được sinh từ vị trí trước, rồi sinh số đo. Các bảng xác suất cục bộ phải được chỉ rõ; hình vẽ không tự quyết định các con số.',265,'Mạng Markov và mạng Bayes cho theo dõi vật thể')


def applications():
    b=''
    pairs=[('Chủ đề','Từ trong tài liệu'),('Cảnh, tư thế','Ảnh dựng từ cảnh'),('Bit gốc + kiểm tra','Thông điệp có nhiễu'),('Quan hệ gia đình','DNA quan sát')]
    for i,(a,c) in enumerate(pairs):
        y=18+i*63
        b+=rect(20,y,265,42,a)+arrow(290,y+21,365,y+21)+rect(375,y,325,42,c)
    return fig(b,'<b>Bốn ứng dụng cùng đi theo một hướng sinh.</b> Mô hình đi từ cấu trúc có ý nghĩa sang dữ liệu quan sát; suy luận thường đi ngược từ dữ liệu về cấu trúc. Mỗi ứng dụng cần những giả định và các phân phối phù hợp với lĩnh vực.',280,'Các ứng dụng mô hình sinh')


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

NUMBERS={
    'z':rf'\(Z={Z}\)',
    'best-prob':rf'\(P(X=(1,2,2))={tex(F(8,Z))}\approx {pct(F(8,Z))}\)',
    'x1':rf'\(P(X_1=1)={tex(MARG[0][1])}\approx {pct(MARG[0][1])}\)',
    'x2':rf'\(P(X_2=1)={tex(MARG[1][1])}\approx {pct(MARG[1][1])}\)',
    'alarm':rf'\(\epsilon={tex(EPS)},\quad \frac{{1}}{{2-\epsilon}}={tex(PB)}\approx {pct(PB)}\)',
    'medical':rf'\(P(C=1\mid H=1)={tex(PC_H)}\approx {pct(PC_H)},\quad P(C=1\mid H=1,I=1)={tex(PC_HI)}\approx {pct(PC_HI)}\)',
}
NUMBERS={key:value.replace('%',r'\%') for key,value in NUMBERS.items()}


def build():
    assert Z==26 and len(POS)==6 and MARG[0][1]==F(9,13) and MARG[1][1]==F(8,13)
    assert sum(ALARM.values())==sum(MED.values())==1
    assert PB==F(20,39) and PC_H==F(5,18) and PC_HI==F(13,98)
    used=set()
    for name in ['mn-1-markov-gibbs.html','bn-1-mo-hinh-lap-trinh.html']:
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
