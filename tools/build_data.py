#!/usr/bin/env python3
"""
Builds the DATA block at the bottom of apps-script/Code.gs:
word pools for every layer, the CIPHER KEY (layer 2), the SERVER LOG text (layer 3)
and the binary numbers of the stair letter cards (layer 4).

Usage:  python3 tools/build_data.py [--seed 2026]
Then replace the last line of apps-script/Code.gs (const DATA = ...) with the printed line.
Changing the seed, LOG or CARDS means you must REPRINT the cipher key, server log and stair cards.
"""
import json, random, sys
SEED = int(sys.argv[sys.argv.index('--seed') + 1]) if '--seed' in sys.argv else 2026

# Words the game may use as passwords (IT words, easy English, uppercase, letters only).
BANK = """ADMIN ALERT ARRAY AUDIO BINARY BLOCK BOOLEAN BOOT BRIDGE BROWSER BUFFER BUG BUTTON BYTE CABLE CACHE CAMERA
CHARGE CHART CHIP CIRCUIT CLASS CLICK CLIENT CLOCK CLONE CLOUD CODE CODER COMMAND COPY CURSOR DATA DEBUG DELETE DESKTOP DEVICE
DIGIT DISK DOMAIN DRIVE EMAIL EMOJI ENTER ERROR EVENT EXCEL FIELD FILE FILTER FOLDER FONT FORMAT FRAME GADGET GAMER GLITCH
GRAPH GRID HACKER HEADER HELLO HTML ICON IMAGE INBOX INDEX INPUT INSERT ITEM JAVA KERNEL KEY LABEL LAPTOP LASER LAYER LEVEL
LINK LINUX LIST LOGIC LOGIN LOOP MACRO MEDIA MEMORY MENU METHOD MODEM MODULE MONITOR MOUSE NETWORK NODE NUMBER OBJECT ONLINE
OPEN OUTPUT PACKET PANEL PASTE PATCH PIXEL PLAYER PLUGIN PORT POWER PRINT PRINTER PROXY PYTHON QUERY QUEUE RANDOM RECORD ROBOT
ROUTER SCREEN SCRIPT SCROLL SEARCH SECRET SENSOR SERVER SIGNAL SLIDE SOCKET SOUND SPEAKER SPRITE STACK STRING SWITCH SYMBOL
SYNTAX SYSTEM TABLE TABLET TOKEN TOOL TOUCH UPDATE UPLOAD USER VALUE VIDEO VIRUS VOICE WIDGET WINDOW WIRE YOUTUBE ZOOM
PASSWORD MODEL PROMPT CHATBOT AGENT TRAIN EDITOR ROUTE STATUS SPACE TIMER SCORE QUIZ CRASH SHELL
COLUMN CELL TOGGLE TOPIC NOTE NULL RETURN WHILE RANGE TUPLE SLICE UPPER LOWER SPLIT MATCH SPEED STEAM SKILL
RADIO RAM CPU USB GPU ACCESS ARCADE ATOM APP ASCII AVATAR UNICODE UNDO REDO UNIT URL USERNAME NINJA NOISE NODES OCTET ORBIT OPTIC GHOST GUEST GAMES YIELD KEYPAD GOOGLE GALAXY GLOBAL HYPER HOTKEY HOST BOARD BACKUP BASIC LEGO LIGHT NIGHT OCEAN TIGER EAGLE DRONE 
""".split()
BANK = sorted(set(w for w in BANK if w.isalpha()))
CARDS = list("ABCDEGHILMNOPRSTU")
def okcards(w): return all(c in CARDS for c in w)
LOG = [
 "SYSTEM BOOT STARTED BY AN UNKNOWN USER",
 "CHECKING MEMORY AND DISK SPACE NOW",
 "FIREWALL WARNING FROM THE SCHOOL ROUTER",
 "BYTE QUIETLY JUMPED INTO THE MAIN SERVER",
 "ALL PASSWORDS CHANGED WITHOUT ANY WARNING",
 "PRINTER IN ROOM SIX IS EXTREMELY HUNGRY",
 "VIRUS SCAN FOUND ZERO VIRUSES BUT ONE BUG",
 "TEACHERS LOCKED OUT OF THEIR OWN EMAIL",
 "COFFEE MACHINE CONNECTED TO THE WIFI",
 "HACKERS WANTED FOR A VERY QUICK RESCUE",
 "KEYBOARD JAMMED BY TOO MUCH PIZZA",
 "BACKUP COPY WAITING IN A SECRET FOLDER",
 "LOADING EXIT CODE BEFORE THE NEXT BREAK",
 "END OF LOG GOOD LUCK HUMANS",
]

letters_in_log = set("".join(LOG).replace(" ", ""))
sub   = [w for w in BANK if 5 <= len(w) <= 7]                          # layer 2: cipher
logp  = [w for w in BANK if 4 <= len(w) <= 6 and set(w) <= letters_in_log]  # layer 3: server log
stair = [w for w in BANK if 4 <= len(w) <= 6 and okcards(w)]            # layer 4: stair cards
morse = [w for w in BANK if 4 <= len(w) <= 6]                          # layer 6: Morse light
term  = [w for w in BANK if len(w) == 5]                               # layer 7: terminal
pools = [sub, logp, stair, morse, term]

# Final master passwords (layer 9). Letter i must start a word in pool i.
FINAL_C = "LOGIN ADMIN CACHE PIXEL MACRO DEBUG LINUX ROBOT MOUSE CLOUD INPUT LASER MODEM PRINT TOKEN BLOCK ARRAY CLASS FRAME PROXY QUERY LOGIC MEDIA RADIO TIMER SCORE SPACE"
final = [f for f in FINAL_C.split() if all(any(w[0] == f[i] and w != f for w in p) for i, p in enumerate(pools))]

rnd = random.Random(SEED)
A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
perm = list(A)
while True:                       # cipher key: no letter may stay the same
    rnd.shuffle(perm)
    if all(a != b for a, b in zip(A, perm)): break
nums = list(range(1, len(CARDS) + 1)); rnd.shuffle(nums)
data = dict(FINAL=final, POOLS=pools, LOG=LOG, SUBST="".join(perm), CARDNUM=dict(zip(CARDS, nums)))
print("const DATA = " + json.dumps(data, separators=(",", ":")) + ";")
