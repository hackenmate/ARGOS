import os,subprocess,sys,shutil
from pathlib import Path
os.chdir(Path(__file__).resolve().parent)
if not all(shutil.which(x) for x in ['curl','ffprobe']):sys.exit('Instala curl y FFmpeg con ffprobe en PATH.')
from motor import *
from verificar import export
if __name__=='__main__':
 export()
 for i in range(120):
  if shutil.disk_usage('.').free<2*1024**3:sys.exit('Pausa por espacio disponible.')
  n=db.execute('select count(*) from medios').fetchone()[0]
  if n==10100:break
  subprocess.run([sys.executable,'motor.py','50'],check=True)
  export()
  if db.execute('select count(*) from medios').fetchone()[0]==n:break
