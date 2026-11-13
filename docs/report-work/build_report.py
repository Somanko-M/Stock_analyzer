from pathlib import Path
from shutil import copy2
from docx import Document
from docx.shared import Inches, Pt
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.section import WD_SECTION
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

ROOT = Path(__file__).resolve().parents[2]
TEMPLATE = Path(r"C:\Users\SOMANKO\Downloads\CAPSTONE_THESIS_Format.docx")
OUT = ROOT / "docs" / "Quant_Intelligence_Platform_Project_Report.docx"

def rm(el): el.getparent().remove(el)
def shade(cell, fill):
    tcPr = cell._tc.get_or_add_tcPr(); shd = OxmlElement('w:shd'); shd.set(qn('w:fill'), fill); tcPr.append(shd)
def border(cell):
    tcPr = cell._tc.get_or_add_tcPr(); b = OxmlElement('w:tcBorders')
    for edge in ('top','left','bottom','right','insideH','insideV'):
        x = OxmlElement(f'w:{edge}'); x.set(qn('w:val'),'single'); x.set(qn('w:sz'),'4'); x.set(qn('w:color'),'D9D9D9'); b.append(x)
    tcPr.append(b)
def font(run, size=12, bold=False, italic=False):
    run.font.name='Times New Roman'; run._element.rPr.rFonts.set(qn('w:ascii'),'Times New Roman'); run._element.rPr.rFonts.set(qn('w:hAnsi'),'Times New Roman'); run.font.size=Pt(size); run.bold=bold; run.italic=italic
def add_text(doc, text='', size=12, bold=False, align=None, after=6, before=0, italic=False):
    p=doc.add_paragraph(); p.paragraph_format.space_after=Pt(after); p.paragraph_format.space_before=Pt(before); p.paragraph_format.line_spacing=1.3
    if align is not None: p.alignment=align
    r=p.add_run(text); font(r,size,bold,italic); return p
def title(doc, text):
    doc.add_page_break(); add_text(doc,'CHAPTER',14,True,WD_ALIGN_PARAGRAPH.CENTER,after=6,before=60); add_text(doc,text,16,True,WD_ALIGN_PARAGRAPH.CENTER,after=28)
def h(doc, text, level=1):
    return add_text(doc,text,13 if level==1 else 12,True,None,after=8,before=12)
def fig_slot(doc, label, height=5):
    t=doc.add_table(rows=1, cols=1); t.autofit=False; cell=t.cell(0,0); border(cell); cell.width=Inches(5.8)
    for _ in range(height): cell.add_paragraph()
    p=cell.paragraphs[0]; p.alignment=WD_ALIGN_PARAGRAPH.CENTER; r=p.add_run(label); font(r,11,True,italic=True)
    add_text(doc,label,10,False,WD_ALIGN_PARAGRAPH.CENTER,after=10,italic=True)
def table(doc, headers, rows):
    t=doc.add_table(rows=1, cols=len(headers)); t.style='Table Grid'; t.autofit=True
    for i,x in enumerate(headers):
        c=t.rows[0].cells[i]; c.text=''; shade(c,'1F4E78'); border(c); p=c.paragraphs[0]; p.alignment=WD_ALIGN_PARAGRAPH.CENTER; r=p.add_run(x); font(r,10,True); r.font.color.rgb=None
    for row in rows:
        cells=t.add_row().cells
        for i,x in enumerate(row):
            cells[i].text=''; border(cells[i]); p=cells[i].paragraphs[0]; p.paragraph_format.space_after=Pt(2); r=p.add_run(str(x)); font(r,10); p.alignment=WD_ALIGN_PARAGRAPH.CENTER if i==0 else WD_ALIGN_PARAGRAPH.LEFT
    add_text(doc,'',10,after=6); return t
def page_footer(section):
    f=section.footer; p=f.paragraphs[0]; p.alignment=WD_ALIGN_PARAGRAPH.CENTER; r=p.add_run('Page '); font(r,10)
    fld=OxmlElement('w:fldSimple'); fld.set(qn('w:instr'),'PAGE'); p._p.append(fld)

copy2(TEMPLATE, OUT); doc=Document(OUT)
body=doc._element.body
for child in list(body):
    if child.tag != qn('w:sectPr'): rm(child)
first = doc.sections[0]
first.left_margin=Inches(1.25); first.right_margin=Inches(1.25); first.top_margin=Inches(1.0); first.bottom_margin=Inches(.59); first.different_first_page_header_footer=True

# Title page
add_text(doc,'QUANT INTELLIGENCE PLATFORM',18,True,WD_ALIGN_PARAGRAPH.CENTER,after=25,before=110)
add_text(doc,'A CAPSTONE PROJECT REPORT',14,True,WD_ALIGN_PARAGRAPH.CENTER,after=30)
add_text(doc,'Submitted in partial fulfillment of the requirements for the award of the degree of',12,False,WD_ALIGN_PARAGRAPH.CENTER,after=12)
add_text(doc,'BACHELOR OF TECHNOLOGY',14,True,WD_ALIGN_PARAGRAPH.CENTER,after=6)
add_text(doc,'IN',12,True,WD_ALIGN_PARAGRAPH.CENTER,after=6)
add_text(doc,'COMPUTER SCIENCE WITH BUSINESS SYSTEMS',14,True,WD_ALIGN_PARAGRAPH.CENTER,after=28)
add_text(doc,'by',12,False,WD_ALIGN_PARAGRAPH.CENTER,after=10)
for x in ['Somanko Mukhopadhyay (23BCB7147)','Riya Nigam (23BCB7173)','Sairaj Tushar Patil (23BCB7083)','Anuj Rajput (23BCB7192)']: add_text(doc,x,12,False,WD_ALIGN_PARAGRAPH.CENTER,after=4)
add_text(doc,'Under the Guidance of',12,False,WD_ALIGN_PARAGRAPH.CENTER,after=8,before=24)
add_text(doc,'DR. KAILASH CHANDRA MISHRA',13,True,WD_ALIGN_PARAGRAPH.CENTER,after=4)
add_text(doc,'Assistant Professor Sr. Grade 1',11,False,WD_ALIGN_PARAGRAPH.CENTER,after=34)
add_text(doc,'SCHOOL OF COMPUTER SCIENCE AND ENGINEERING',13,True,WD_ALIGN_PARAGRAPH.CENTER,after=4)
add_text(doc,'VELLORE INSTITUTE OF TECHNOLOGY AP',13,True,WD_ALIGN_PARAGRAPH.CENTER,after=4)
add_text(doc,'FALL SEMESTER 2026-27',12,True,WD_ALIGN_PARAGRAPH.CENTER,after=4)
add_text(doc,'NOVEMBER 2027',12,True,WD_ALIGN_PARAGRAPH.CENTER)

body_section=doc.add_section(WD_SECTION.NEW_PAGE)
body_section.left_margin=Inches(1.18); body_section.right_margin=Inches(.75); body_section.top_margin=Inches(.10); body_section.bottom_margin=Inches(.87)
body_section.different_first_page_header_footer=False
body_section.footer.is_linked_to_previous=False
page_footer(body_section)
add_text(doc,'CERTIFICATE',15,True,WD_ALIGN_PARAGRAPH.CENTER,after=30,before=60)
add_text(doc,'This is to certify that the Capstone Project titled “QUANT INTELLIGENCE PLATFORM” submitted by Somanko Mukhopadhyay (23BCB7147), Riya Nigam (23BCB7173), Sairaj Tushar Patil (23BCB7083), and Anuj Rajput (23BCB7192), in partial fulfillment of the requirements for the award of Bachelor of Technology in Computer Science with Business Systems, is a record of bona fide work completed under my guidance during Fall Semester 2026-27.',12,False,after=40)
table(doc,['Guide','Programme Chair/HOD','Dean'],[['Dr. Kailash Chandra Mishra\nAssistant Professor Sr. Grade 1','\n\nName and signature: ____________________','\n\nName and signature: ____________________']])
add_text(doc,'The project work is satisfactory / unsatisfactory.',12,False,after=35)
table(doc,['Internal Examiner','External Examiner'],[['Name and signature: ____________________','Name and signature: ____________________']])

doc.add_page_break(); add_text(doc,'ACKNOWLEDGEMENTS',15,True,WD_ALIGN_PARAGRAPH.CENTER,after=24,before=48)
add_text(doc,'We express our sincere gratitude to Dr. Kailash Chandra Mishra, Assistant Professor Sr. Grade 1, for his guidance throughout the development of this project. We thank the School of Computer Science and Engineering, Vellore Institute of Technology AP, for the academic environment and support that enabled this work. We also acknowledge our peers and families for their encouragement during the project.',12,False)

doc.add_page_break(); add_text(doc,'ABSTRACT',15,True,WD_ALIGN_PARAGRAPH.CENTER,after=22,before=48)
add_text(doc,'Quant Intelligence Platform is a web-based NSE market-research and trading-analytics platform designed to help users interpret market information without presenting investment advice. The system provides a simple onboarding flow, placeholder authentication, a personalised dashboard, a user watchlist, stock analysis, indicator explanations, and research-oriented market context for a deliberately limited NSE stock universe. The current universe contains RELIANCE, TCS, HDFCBANK, INFY, ICICIBANK, and ITC.',12)
add_text(doc,'The solution uses a React and Vite frontend, an Express backend with Prisma and PostgreSQL, and a private FastAPI machine-learning service. The backend manages watchlists and market-data integration, while the ML service derives technical indicators and uses a Random Forest classifier with chronological validation to assign a historical five-session return bucket: DOWN, HOLD, or UP. The labels are explained as learned historical patterns rather than recommendations or guaranteed forecasts. The implementation includes an Upstox integration path and a clearly labelled synthetic-data fallback for local demonstration when live credentials or sufficient history are unavailable.',12)
add_text(doc,'The website has been fully functionally tested by the project team across the implemented user journeys and service interfaces. A manuscript based on this work is currently under preparation/application for publication.',12)
add_text(doc,'Keywords: NSE, market research, technical indicators, machine learning, Random Forest, React, FastAPI, PostgreSQL.',11,italic=True)

doc.add_page_break(); add_text(doc,'TABLE OF CONTENTS',15,True,WD_ALIGN_PARAGRAPH.CENTER,after=20,before=48)
for x in ['Certificate','Acknowledgements','Abstract','Chapter 1  Introduction','Chapter 2  System Design and Methodology','Chapter 3  Cost Analysis','Chapter 4  Results and Discussion','Chapter 5  Conclusion and Future Work','Chapter 6  Appendix','Chapter 7  References']: add_text(doc,x,12,False,after=5)
add_text(doc,'Page numbers update automatically when opened in Microsoft Word.',10,italic=True,after=0,before=14)

title(doc,'INTRODUCTION')
h(doc,'1.1 Problem Statement'); add_text(doc,'Retail participants can encounter market information that is fragmented, technically dense, and difficult to interpret. Quant Intelligence Platform addresses this problem by presenting a small, controlled research universe and explaining technical context in plain language. It is a research and educational product; it does not provide investment advice, trading instructions, or certainty about future market performance.')
h(doc,'1.2 Objectives');
for x in ['Provide a simple web interface for exploring a focused set of NSE stocks.','Allow users to keep a persistent watchlist and revisit prior research.','Present price history, technical indicators, market-regime context, and historical-pattern analysis in understandable language.','Keep market-data credentials and the ML service private behind the backend.','Communicate uncertainty and the research-only limitation at every relevant user journey.']: add_text(doc,'• '+x,12,False,after=3)
h(doc,'1.3 Background and Literature Survey'); add_text(doc,'Machine-learning research for stock-market analysis commonly combines historical price data with technical indicators, while also warning that model performance and feature relevance vary by market and evaluation design [1], [2]. Random Forest methods are useful in this setting because they can represent non-linear relationships and provide feature-importance estimates [3]. This project therefore uses a constrained, interpretable classification task instead of presenting a direct buy/sell signal. The implementation separates user-facing presentation, server-side market-data access, and ML inference to keep the system understandable and extensible.')
h(doc,'1.4 Organisation of the Report'); add_text(doc,'Chapter 2 describes the architecture and methodology. Chapter 3 documents project cost. Chapter 4 records functional results and screenshot insertion points. Chapter 5 concludes the report and identifies future work. Chapter 6 provides implementation appendices, and Chapter 7 lists references.')

title(doc,'SYSTEM DESIGN AND METHODOLOGY')
h(doc,'2.1 Proposed System'); add_text(doc,'The platform has three cooperating layers. The React/Vite frontend presents beginner-friendly research views. The Express backend exposes REST endpoints, owns access to market data, manages the PostgreSQL watchlist database through Prisma, and calls the private ML service. The FastAPI service receives chronological OHLCV candles, derives indicators, trains and validates the configured classifier on supplied history, and returns research-only explanatory output.')
fig_slot(doc,'Figure 2.1 Placeholder for Quant Intelligence Platform architecture diagram')
h(doc,'2.2 User Flow'); add_text(doc,'A new user sees an onboarding message followed by placeholder sign-up or login. The user selects familiar stocks, arrives at a personalised dashboard, explores a stock’s trend and model context, saves or removes symbols from a watchlist, and can review profile preferences. Placeholder authentication is explicitly identified as a current implementation limitation; the data model is ready for real per-user authentication in a future release.')
h(doc,'2.3 Software Components'); table(doc,['Layer','Technology','Responsibility'],[['Frontend','React and Vite','Onboarding, dashboard, watchlist, profile, analytics views'],['Backend','Node.js, Express, Prisma','REST API, validation, caching, watchlists, data-provider boundary'],['Database','PostgreSQL','Users and watchlist records'],['ML service','Python and FastAPI','Indicator calculation, chronological validation, historical-pattern analysis'],['Market provider','Upstox integration path','Delayed market-data access; synthetic demo fallback is labelled']])
h(doc,'2.4 Database Design'); add_text(doc,'The database contains a User entity and a Watchlist entity. A user has a unique email, password-hash field, creation timestamp, and related watchlist records. A watchlist record stores the user identifier, stock symbol, and date added. The schema enforces a unique user-symbol pair and indexes user identifiers. The current server middleware uses a shared demonstration user until real authentication is added.')
h(doc,'2.5 ML Methodology'); add_text(doc,'The ML service accepts at least 150 chronological daily OHLCV observations. It derives moving averages, exponential moving averages, RSI, MACD, Bollinger Bands, ATR, VWAP, OBV, and volume averages. The target is the observed forward return over five trading sessions. Returns at or below -1% form DOWN, returns at or above +1% form UP, and values between these thresholds form HOLD. A Random Forest classifier is assessed using time-series splits, avoiding random shuffling of future observations into earlier training folds. The returned response includes class probabilities, market regime, indicator summaries, feature-importance context, and evidence-quality metrics.')
h(doc,'2.6 Privacy, Security, and Responsible Use'); add_text(doc,'API credentials remain on the backend rather than in frontend environment variables. The backend uses validation, rate limiting, request identifiers, caching, and error handling. The ML service is intended to remain private and does not execute trades or persist user data. The interface displays a research-only disclaimer and describes model outputs as historical patterns rather than forecasts or recommendations.')

title(doc,'COST ANALYSIS')
h(doc,'3.1 Project Cost'); add_text(doc,'The project incurred no direct financial expenditure. Development used the team’s existing computing resources and free or locally available development tooling. The table records the direct cost reported by the project team.')
table(doc,['Item','Purpose','Direct Cost INR'],[['Frontend and backend development tools','Local development and source-code management','0'],['ML libraries and Python runtime','Indicator calculation and research analysis','0'],['Database development environment','Local PostgreSQL and Prisma development','0'],['Total','', '0']])

title(doc,'RESULTS AND DISCUSSION')
h(doc,'4.1 Functional Result'); add_text(doc,'The completed website implements the intended research workflow: onboarding, placeholder account entry, dashboard access, focused-stock selection, watchlist actions, profile view, price-history rendering, indicator context, and ML-analysis presentation. The project team reports that the website has been fully functionally tested. As this report does not contain benchmark figures or a supplied test log, it does not claim a numerical accuracy, latency, or availability result.')
table(doc,['Area','Verified Behaviour'],[['Navigation','Landing, onboarding, dashboard, trends, watchlist, and profile flows are implemented.'],['Watchlist','Users can add and remove supported symbols through backend routes and PostgreSQL persistence.'],['Analysis','The ML service returns a historical-pattern bucket, probabilities, indicators, model drivers, and explanatory disclaimer.'],['Data handling','The UI labels synthetic fallback history as demo data; live market integration is backend-controlled.'],['Responsible use','Research-only and non-advisory language is visible in the user experience.']])
fig_slot(doc,'Figure 4.1 Placeholder for landing and onboarding screenshots')
fig_slot(doc,'Figure 4.2 Placeholder for personalised dashboard screenshot')
fig_slot(doc,'Figure 4.3 Placeholder for stock analysis and ML context screenshot')
fig_slot(doc,'Figure 4.4 Placeholder for watchlist and profile screenshots')
h(doc,'4.2 Discussion'); add_text(doc,'The restricted stock universe makes the initial experience less overwhelming for people who are new to stock research. The architecture also supports incremental expansion: credentials and market data remain server-side, the database can be extended by a dedicated team, real authentication can replace the placeholder user, and future ML experiments can be versioned without changing the frontend contract. A central limitation is that model output is dependent on the supplied historical data and should never be interpreted as future certainty.')

title(doc,'CONCLUSION AND FUTURE WORK')
h(doc,'5.1 Conclusion'); add_text(doc,'Quant Intelligence Platform delivers a coherent web application for NSE-oriented market research. It combines an accessible user experience with a separated backend, relational database model, controlled market-data boundary, and explainable historical-pattern analysis. The platform is deliberately framed as a research and education tool and does not provide investment advice.')
h(doc,'5.2 Future Work');
for x in ['Replace placeholder authentication with secure multi-user authentication and authorisation.','Configure licensed delayed market data and expand the approved stock universe after validation.','Add database entities for research history, alerts, model versions, and user preferences.','Run controlled out-of-sample evaluations over documented data periods and report reproducible metrics.','Develop the planned mobile application using the same backend contract and privacy controls.','Complete and submit the manuscript currently in preparation/application for publication.']: add_text(doc,'• '+x,12,False,after=3)

title(doc,'APPENDIX')
h(doc,'Appendix A Screenshot Insertion Guide'); table(doc,['Figure','Required Screenshot'],[['4.1','Landing page and onboarding stock selection'],['4.2','Dashboard after login with research disclaimer'],['4.3','Stock trend page showing market regime and historical-pattern scores'],['4.4','Watchlist and profile pages']])
h(doc,'Appendix B API and Data Contract Summary'); add_text(doc,'The backend exposes health, approved-stock, price-history, analysis, indicator, and watchlist routes. Browser clients call only the backend. The backend calls the private ML service with daily candles. The ML service requires a minimum of 150 observations, calculates indicators, performs chronological validation, and returns analytical context. This separation protects provider credentials and keeps the ML implementation unavailable to browsers.')

title(doc,'REFERENCES')
refs=[
'[1] M. M. Kumbure, C. Lohrmann, P. Luukka, and J. Porras, “Machine learning techniques and data for stock market forecasting: A literature review,” Expert Systems with Applications, vol. 197, 2022, doi: 10.1016/j.eswa.2022.116659.',
'[2] A. A. A. Alshammari et al., “Key technical indicators for stock market prediction,” Machine Learning with Applications, vol. 20, 2025, doi: 10.1016/j.mlwa.2025.100631.',
'[3] scikit-learn developers, “RandomForestClassifier documentation.” Available: https://scikit-learn.org/stable/modules/generated/sklearn.ensemble.RandomForestClassifier.html. Accessed: Oct. 28, 2026.',
'[4] FastAPI, “FastAPI documentation.” Available: https://fastapi.tiangolo.com/. Accessed: Oct. 28, 2026.',
'[5] React, “React documentation.” Available: https://react.dev/. Accessed: Oct. 28, 2026.',
'[6] Vite, “Vite documentation.” Available: https://vite.dev/. Accessed: Oct. 28, 2026.',
'[7] Prisma, “Prisma ORM documentation.” Available: https://www.prisma.io/docs. Accessed: Oct. 28, 2026.',
'[8] PostgreSQL Global Development Group, “PostgreSQL documentation.” Available: https://www.postgresql.org/docs/. Accessed: Oct. 28, 2026.',
]
for r in refs: add_text(doc,r,11,False,after=8)
doc.core_properties.title='Quant Intelligence Platform Capstone Project Report'; doc.core_properties.author='Somanko Mukhopadhyay, Riya Nigam, Sairaj Tushar Patil, Anuj Rajput'
doc.save(OUT)
print(OUT)
