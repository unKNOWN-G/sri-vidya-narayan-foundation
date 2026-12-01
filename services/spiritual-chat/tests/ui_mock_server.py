"""Deterministic browser QA only. Never included in the public build or Lambda."""
import json,time,threading
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
PROJECT=Path(__file__).resolve().parents[1]
ROOT=PROJECT/'public' if (PROJECT/'public').is_dir() else PROJECT.parents[1]/'src/ask-swamiji'
counts={};lock=threading.Lock()
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(ROOT),**kwargs)
 def do_POST(self):
  if self.path!='/api/chat':self.send_error(404);return
  data=json.loads(self.rfile.read(int(self.headers['Content-Length'])));q=data.get('question','')
  with lock:counts[q]=counts.get(q,0)+1;attempt=counts[q]
  if 'slow' in q.lower():time.sleep(4)
  else:time.sleep(.4)
  failed='error' in q.lower() and attempt==1
  result={'error':'A temporary QA connection error. Please retry.'} if failed else {'answer':'**A clearer perspective begins with attention.** This is a deterministic browser QA reflection, not a quotation from the book. [1]\n\n### A small practice\n\n- Pause before reacting.\n- Notice what is changing.\n- Return to what matters. [2]\n\n> This blockquote is a formatting test.\n\n'+('A longer reflection for scroll verification. '*230 if 'long' in q.lower() else 'You can continue with a follow-up question.'),'sources':[{'id':1,'title':'Bhaja Govindam','page':12,'excerpt':'QA book-excerpt fixture one. Used only to verify the source reader.'},{'id':2,'title':'Bhaja Govindam','page':13,'excerpt':'QA book-excerpt fixture two. <script>This must appear as text.</script>'}]}
  raw=json.dumps(result).encode();self.send_response(503 if failed else 200);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(raw)));self.end_headers()
  try:self.wfile.write(raw)
  except (BrokenPipeError,ConnectionResetError):pass
if __name__=='__main__':
 print('QA fixture: http://127.0.0.1:8893/chat.html',flush=True);ThreadingHTTPServer(('127.0.0.1',8893),Handler).serve_forever()
