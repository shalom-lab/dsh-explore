import xml.etree.ElementTree as ET,sys,subprocess,json
keys='HV001 HV002 HV005 HV009 HV021 HV022 HV023 HV024 HV025 HV201 HV226 HV270 HVIDX HV101 HV102 HV103 HV104 HV105 HV111 HV112 HV113 HV114 V001 V002 V003 V005 V008 V011 V012 V201 V202 V203 V204 V205 V206 V207 V218 BIDX BORD B0 B1 B2 B3 B4 B5 B7 B8 B9 B16 B19 V034 MV001 MV002 MV003 MV012'.split()
xml=open(sys.argv[1],'rb').read() if len(sys.argv)>1 else subprocess.check_output(['curl','-fsSL','https://microdata.worldbank.org/metadata/export/3825/ddi'])
root=ET.fromstring(xml)
assert root.get('ID')=='BGD_2017_DHS_v01_M'
files={f.get('ID'):f.findtext('.//{*}fileName') for f in root.findall('.//{*}fileDscr')}
result={}
for v in root.findall('.//{*}var'):
 k=v.get('name','').upper()
 if k in keys and k not in result: result[k]=[v.findtext('{*}labl'),files.get(v.get('files')),v.get('ID')]
assert len(result)>40
json.dump(result,open('src/bd.json','w'),indent=2)
