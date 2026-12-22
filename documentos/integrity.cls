% Clase de documentos de Integrity Research Program.
% Formato de artículo científico a dos columnas, tamaño carta, con logo, correo y lema.
% Compila con XeLaTeX o Tectonic. No se edita a mano por documento: los datos los pone generar.mjs.
\NeedsTeXFormat{LaTeX2e}
\ProvidesClass{integrity}[2026/12/22 Integrity Research Program]
\LoadClass[10pt,letterpaper]{article}

\RequirePackage[letterpaper,left=1.6cm,right=1.6cm,top=2.75cm,bottom=1.9cm,headheight=1.5cm,headsep=0.5cm,footskip=0.8cm,columnsep=0.7cm]{geometry}
\RequirePackage{fontspec}
\setmainfont{texgyretermes}[Extension=.otf,UprightFont=*-regular,BoldFont=*-bold,ItalicFont=*-italic,BoldItalicFont=*-bolditalic]
\setsansfont{texgyreheros}[Extension=.otf,UprightFont=*-regular,BoldFont=*-bold,ItalicFont=*-italic,BoldItalicFont=*-bolditalic]
\RequirePackage[spanish,es-noshorthands,es-nodecimaldot,es-noindentfirst]{babel}
\RequirePackage{xcolor,graphicx,fancyhdr,tabularx,booktabs,enumitem,lastpage,array,ragged2e,multicol}
\setlength\columnsep{0.7cm}
\setlength\columnseprule{0pt}
\RequirePackage[hidelinks]{hyperref}
\RequirePackage{xurl}
\urlstyle{same}

\definecolor{irpverde}{HTML}{1F4B35}
\definecolor{irptinta}{HTML}{101210}
\definecolor{irpapoyo}{HTML}{3D423B}
\definecolor{irplinea}{HTML}{C9C4B8}
\color{irptinta}

\newcommand\irpcorreo{integrity.innovate@gmail.com}
\newcommand\irplema{Uniendo mentes, conectando saberes, expandiendo horizontes}
\newcommand\irpwhatsapp{}
\newcommand\irpsitio{}
\newcommand\irptipo{}
\newcommand\irpcodigo{}
\newcommand\irpfecha{\today}

\setlength\parindent{0pt}
\setlength\parskip{3.5pt plus 1pt}
\linespread{1.04}
\sloppy
\setlist{nosep,leftmargin=1.2em,topsep=2pt}

% Encabezado y pie
\pagestyle{fancy}
\fancyhf{}
\renewcommand\headrulewidth{0.5pt}
\renewcommand\headrule{{\color{irplinea}\hrule height\headrulewidth width\headwidth}}
\fancyhead[L]{%
  \raisebox{-0.42\height}{\includegraphics[height=1.05cm]{logo.pdf}}\hspace{6pt}%
  \begin{tabular}[c]{@{}l@{}}
    {\sffamily\bfseries\small\color{irpverde}INTEGRITY RESEARCH PROGRAM}\\[-1pt]
    {\itshape\footnotesize\color{irpapoyo}\irplema}
  \end{tabular}}
\fancyhead[R]{%
  \begin{tabular}[c]{@{}r@{}}
    {\sffamily\bfseries\small\color{irpverde}\irptipo}\\[-1pt]
    {\sffamily\footnotesize\color{irpapoyo}\irpcodigo\ \textbullet\ \irpfecha}
  \end{tabular}}
\fancyfoot[L]{\sffamily\scriptsize\color{irpapoyo}\irpcorreo\ \textbullet\ WhatsApp \irpwhatsapp}
\fancyfoot[R]{\sffamily\scriptsize\color{irpapoyo}Página \thepage\ de \pageref{LastPage}}
\fancypagestyle{plain}{}
\AddToHook{shipout/background}{\put(0,-6pt){\color{irpverde}\rule{\paperwidth}{6pt}}}

% Secciones numeradas, como en un artículo
\renewcommand\section{\@startsection{section}{1}{0pt}{9pt plus 2pt}{3pt}{\sffamily\bfseries\small\color{irpverde}\MakeUppercase}}
\renewcommand\subsection{\@startsection{subsection}{2}{0pt}{6pt plus 2pt}{2pt}{\sffamily\bfseries\small\color{irptinta}}}
\renewcommand\thesection{\arabic{section}}
\renewcommand\@seccntformat[1]{\csname the#1\endcsname.\enspace}

% Bloque de título a todo lo ancho (título, partes y resumen)
% El cuerpo va a dos columnas balanceadas (multicol), como en una revista científica.
\newcommand\irptitulo[3]{% #1 título, #2 subtítulo, #3 resumen
    {\sffamily\bfseries\LARGE\color{irpverde}#1\par}\vspace{2pt}
    {\large #2\par}\vspace{6pt}
    {\color{irpverde}\rule{\textwidth}{0.8pt}}\par\vspace{3pt}
    \begin{minipage}{\textwidth}\small #3\end{minipage}\par\vspace{3pt}
    {\color{irplinea}\rule{\textwidth}{0.5pt}}\par\vspace{4pt}
  \begin{multicols}{2}}
\AtEndDocument{\end{multicols}}
\newcommand\resumen[1]{{\sffamily\bfseries\footnotesize\color{irpverde}RESUMEN\enspace}#1}
\newcommand\dato[2]{{\sffamily\footnotesize\color{irpapoyo}#1}\enspace #2}

% Tablas
\newcolumntype{R}{>{\raggedleft\arraybackslash}X}
\newcolumntype{L}{>{\raggedright\arraybackslash}X}
\renewcommand\arraystretch{1.18}
\newcommand\cabeza[1]{\leavevmode{\sffamily\bfseries\footnotesize\color{irpverde}#1}}

% Firmas
\newcommand\firma[2]{%
  \begin{minipage}[t]{0.46\linewidth}\centering
    \vspace{1.3cm}{\color{irpapoyo}\rule{\linewidth}{0.4pt}}\\
    {\small #1}\\{\footnotesize\color{irpapoyo}#2}
  \end{minipage}}

% Nota final pequeña
\newcommand\notafinal[1]{\par\vspace{6pt}{\footnotesize\color{irpapoyo}#1\par}}
\endinput
