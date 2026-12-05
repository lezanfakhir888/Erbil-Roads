"""Erbil Roads — local Detailed Analysis. Run with Python 3.11 or later: python launch.py"""
from __future__ import annotations
import argparse,gzip,importlib.util,json,pathlib,threading,webbrowser
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from urllib.parse import urlsplit
from analysis import Atlas

ROOT=pathlib.Path(__file__).resolve().parent

def make_handler(atlas):
    config=json.loads((ROOT/'config.json').read_text())
    detail_state={'engine':None};detail_lock=threading.Lock()
    def detailed_engine():
        if detail_state['engine'] is None:
            with detail_lock:
                if detail_state['engine'] is None:
                    from detail_analysis import DetailEngine
                    detail_state['engine']=DetailEngine(atlas)
        return detail_state['engine']
    class Handler(SimpleHTTPRequestHandler):
        def __init__(self,*args,**kwargs):super().__init__(*args,directory=str(ROOT/'dist'),**kwargs)
        def log_message(self,format,*args):
            if '/api/' not in str(args[0]):super().log_message(format,*args)
        def payload(self,data,status=200,kind='application/json; charset=utf-8',filename=None):
            raw=data if isinstance(data,bytes) else json.dumps(data,ensure_ascii=False,separators=(',',':')).encode()
            compressed='gzip' in self.headers.get('Accept-Encoding','') and kind.startswith('application/json') and len(raw)>65536
            if compressed:raw=gzip.compress(raw,compresslevel=4)
            self.send_response(status)
            if compressed:self.send_header('Content-Encoding','gzip');self.send_header('Vary','Accept-Encoding')
            self.send_header('Content-Type',kind);self.send_header('Content-Length',str(len(raw)));self.send_header('Cache-Control','no-store')
            if filename:self.send_header('Content-Disposition',f'attachment; filename="{filename}"')
            self.end_headers()
            try:self.wfile.write(raw)
            except (BrokenPipeError,ConnectionResetError):pass
        def do_POST(self):
            path=urlsplit(self.path).path
            if path not in ['/api/detail','/api/detail/export']:return self.payload({'error':'Not found'},404)
            if not self.headers.get('Content-Type','').startswith('application/json'):return self.payload({'error':'json_required'},415)
            origin=self.headers.get('Origin')
            if origin and urlsplit(origin).netloc!=self.headers.get('Host'):return self.payload({'error':'origin_not_allowed'},403)
            try:
                size=int(self.headers.get('Content-Length','0'))
                if not 0<size<=1048576:raise ValueError('request_size_invalid')
                body=json.loads(self.rfile.read(size))
                if not isinstance(body,dict):raise ValueError('json_object_required')
                engine=detailed_engine()
                if path.endswith('/export'):
                    report=engine.get_cached(body.get('analysis_id',''))
                    data=engine.export_package(report,body.get('lang','en'))
                    return self.payload(data,kind='application/zip',filename='Erbil_Detailed_Analysis_'+report['analysis_id']+'.zip')
                return self.payload(engine.analyze(body))
            except ModuleNotFoundError:return self.payload({'error':'gis_dependencies_missing','message':'Close the server and run run.bat or python launch.py to install the detailed-analysis engine.'},503)
            except (ValueError,TypeError,KeyError,OverflowError) as exc:return self.payload({'error':str(exc)},400)
            except Exception as exc:
                print('Detailed analysis failed:',repr(exc),flush=True)
                return self.payload({'error':'analysis_failed_qa','message':'The computation could not be verified. Review the selection and try again.'},500)
        def do_GET(self):
            request=urlsplit(self.path)
            if request.path=='/api/health':return self.payload({'status':'ok','engine':'Python','project':'Erbil Roads — Detailed Analysis','snapshot':atlas.data['meta']['osm_timestamp'],'boundary_version':atlas.data['meta'].get('boundary_version'),'version':'3.0','config':config,'detailed_analysis':all(importlib.util.find_spec(m) is not None for m in ['shapely','pyproj'])})
            if request.path=='/data/atlas.json':return self.payload(atlas.data)
            if request.path=='/api/config':return self.payload(config)
            if request.path.startswith('/api/'):return self.payload({'error':'Not found'},404)
            # The homepage is the engine, not the hosted atlas overview.
            if request.path in ('/', '/index.html', '/detailed'):
                self.path='/detailed.html'
            return super().do_GET()
    return Handler

def main():
    config=json.loads((ROOT/'config.json').read_text());parser=argparse.ArgumentParser(description='Start the bilingual Erbil Detailed Analysis engine.')
    parser.add_argument('--host',choices=['127.0.0.1','localhost'],default='127.0.0.1');parser.add_argument('--strictPort',action='store_true');parser.add_argument('--port',type=int,default=config['default_port']);parser.add_argument('--no-browser',action='store_true');args=parser.parse_args()
    atlas=Atlas();server=None
    for port in range(args.port,args.port+(1 if args.strictPort else 10)):
        try:server=ThreadingHTTPServer((args.host,port),make_handler(atlas));break
        except OSError:continue
    if server is None:raise SystemExit('No available local port. Try python app.py --port 9000')
    url=f'http://127.0.0.1:{port}'
    print('\nErbil Roads — Detailed Analysis\n'+url+'\nEnglish / Kurdish Sorani\nPress Ctrl+C to stop.\n',flush=True)
    if not args.no_browser:threading.Timer(.7,lambda:webbrowser.open(url)).start()
    try:server.serve_forever()
    except KeyboardInterrupt:print('\nDashboard stopped.')
    finally:server.server_close()

if __name__=='__main__':main()

