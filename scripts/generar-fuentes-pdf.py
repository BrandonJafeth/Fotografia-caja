"""Letras del reporte en PDF: Poppins (licencia OFL) con el signo de colón (₡), que la original no trae.

Uso, desde la raíz del proyecto:  pip install fonttools ; python scripts/generar-fuentes-pdf.py
"""
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

ORIGEN = "node_modules/@fontsource/poppins/files/poppins-latin-{}-normal.woff"
DESTINO = "src/features/reports/fuentes/reporte-{}.ttf"

for peso, grosor in (("400", 52), ("700", 82)):
    f = TTFont(ORIGEN.format(peso))
    glifos, cmap = f.getGlyphSet(), f.getBestCmap()
    ancho = f["hmtx"][cmap[ord("C")]][0]
    alto = f["OS/2"].sCapHeight

    # La C de Poppins con dos rayas inclinadas encima
    pen = TTGlyphPen(None)
    c = DecomposingRecordingPen(glifos)
    glifos[cmap[ord("C")]].draw(c)
    c.replay(pen)
    abajo, arriba, inclina = -90, alto + 90, 170
    for x in (ancho * 0.27, ancho * 0.27 + grosor * 2.4):
        puntos = [(x, abajo), (x + inclina, arriba), (x + inclina + grosor, arriba), (x + grosor, abajo)]
        pen.moveTo(puntos[0])
        for p in puntos[1:]:
            pen.lineTo(p)
        pen.closePath()

    f.setGlyphOrder(f.getGlyphOrder() + ["colonsign"])
    f["glyf"]["colonsign"] = pen.glyph()
    f["glyf"]["colonsign"].recalcBounds(f["glyf"])
    f["hmtx"]["colonsign"] = (ancho, f["glyf"]["colonsign"].xMin)
    for tabla in f["cmap"].tables:
        if tabla.isUnicode():
            tabla.cmap[0x20A1] = "colonsign"
    for sobra in ("GSUB", "GPOS", "GDEF", "kern", "DSIG"):
        if sobra in f:
            del f[sobra]
    f.flavor = None
    f.save(DESTINO.format(peso))
