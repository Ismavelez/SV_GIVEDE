# Datos

Tablas del MDOC CFE Diseño por Viento 2020 que usa la app, como scripts clásicos (abren con doble clic).

| Archivo | Contenido | Fuente | Verificación |
| --- | --- | --- | --- |
| `tablas-mdoc.js` | Categorías de terreno; c, α y δ; factor de topografía; Ω por altitud; periodo de retorno por grupo | Tablas 4.2.1, 4.2.2, 4.2.3 y 4.3.1; inciso 4.2.2.1 | 8 casos del Sistema Viento; `datos.test.js` |
| `ciudades.js` | 176 ciudades: coordenadas, altitud, temperatura, VR para 10, 50 y 200 años, VR óptimas Q5 y Q15 | Apéndice 4C, Tablas C.1, C.2 y C.3 | Las 3 tablas cuadran entre sí; coinciden con el Sistema Viento; `datos.test.js` |

Fuente: PDF de trabajo del MDOC (posible revisión de octubre de 2018; no se consiguió la edición oficial).
Los mapas de isotacas (etapa 4) son datos de CFE e INEEL.
