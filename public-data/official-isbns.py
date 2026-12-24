"""Build only the exact ISBN index. Run locally with official designation XLSX files."""
import collections
import json
import re
import sys
from pathlib import Path
import openpyxl

def isbn13(value):
    s = re.sub(r'[\s-]', '', str(value)).upper()
    if re.fullmatch(r'\d{9}[\dX]', s):
        if sum((10-i)*(10 if c=='X' else int(c)) for i,c in enumerate(s)) % 11:
            return
        s='978'+s[:9]
        return s+str(-sum(int(c)*(1+2*(i%2)) for i,c in enumerate(s))%10)
    if re.fullmatch(r'97[89]\d{10}', s) and not sum(int(c)*(1+2*(i%2)) for i,c in enumerate(s))%10:
        return s
