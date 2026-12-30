# ARGOS · Archivo visual de astronomía

[Abrir la galería en Pages](https://hackenmate.github.io/ARGOS/) · [Descargar ARGOS para Windows x64](https://github.com/hackenmate/ARGOS/raw/refs/heads/main/ARGOS_Windows.zip)

## Fase 2 · Galería web

Explora las nueve colecciones, busca por título original, identificador o fecha y marca favoritos en el navegador. El visor admite flechas, rueda, doble clic, arrastre, pellizco y las teclas +, −, 0 y Escape. Los videos usan los controles del navegador. En móvil toca los botones laterales para cambiar de video.

El sitio utiliza data/catalog.json con 10 100 entradas. Cada fila contiene identificador, título, fecha de archivo, crédito, vista previa, ficha de origen y variantes MP4. La fecha de catálogo puede diferir de la captura. Los servidores de NASA y ESA/Webb entregan la mayor parte del contenido bajo demanda. Cuando hay una versión ampliada se solicita al abrir el visor. El zoom no añade resolución al original. Las portadas y una selección de vistas se incluyen en covers.json y cache.json. El video de muestra International Observe the Moon Night, NASA HQ, se incluye en MP4 y WebM para compatibilidad. Los créditos y enlaces se muestran en cada ficha.

Para pruebas locales sirve la raíz por HTTP, por ejemplo con python -m http.server 8080. La demo de descargas anterior se conserva en simulador.html. El sitio y el recopilador para Windows funcionan por separado.

## Descargar la colección real

Extrae el ZIP y abre ARGOS.exe en Windows x64. Se abrirá un servidor de uso local en 127.0.0.1 con un puerto temporal. Indica una carpeta con varios GB libres y pulsa **Iniciar descarga**. Para continuar, vuelve a abrir el ejecutable con la misma carpeta. Usa **Salir de ARGOS** para finalizar. No ejecutes dos instancias sobre el mismo destino.

El programa incluye 10 000 referencias a vistas previas JPG y 100 referencias de video. La disponibilidad de cada recurso depende de la fuente. Los archivos .part se reanudan cuando el servidor admite solicitudes de rango. Revisa errores.log y ARGOS_local.csv para consultar errores y archivos revisados en la sesión. datos.csv contiene el inventario histórico de partida. El estado Local de ese CSV se refiere al lote inicial de preparación, no al equipo del usuario.

El binario no tiene firma digital. SHA-256 de ARGOS.exe

    24aabf980895b906ceeac239421b9b112b5a123944b6020165c099bc6ecc51b0

## Desarrollo

Con Go 1.24.4, desde Bash en la raíz del repositorio

    go test ./...
    GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags="-s -w -H=windowsgui" -o ARGOS.exe .

main.go incorpora panel.html y datos.csv. La galería es independiente. GitHub Actions publica index.html, app.js, simulador.html y data/. Para la primera activación selecciona GitHub Actions en Settings → Pages y ejecuta el flujo Publicar interfaz de ARGOS.

## Recopilador original

ARGOS_Fase1 contiene las herramientas Python, las colas de reserva y las tres guías SKILL.md. Es opcional. Desde ese directorio usa Python 3.10+, Pillow, curl y ffprobe y ejecuta python continuar.py en una carpeta independiente de la versión Windows. El repositorio excluye la caché, el estado local y los medios descargados. Los archivos se obtienen directamente de los proveedores.

## Procedencia

[NASA Image and Video Library](https://images.nasa.gov/) y [ESA/Webb](https://esawebb.org/images/). Fondo del panel de Hubble, NASA. Consulta la ficha de cada recurso para verificar autoría, derechos y contexto. La clasificación temática es automática e incluye divulgación y material de misiones. Las vistas previas tienen resolución limitada. Esta versión no realiza análisis de anomalías.

## Fase 3 · [Barrido visual](https://hackenmate.github.io/ARGOS/#barrido)

Abre Barrido y elige una colección o las nueve. Inicia el recorrido con la pestaña abierta. Los datos se solicitan bajo demanda. La cola alterna colecciones y prioriza vistas incluidas en el sitio. Una pausa espera el archivo activo. Si se cierra la pestaña, vuelve al mismo navegador y pulsa Reanudar. La base IndexedDB guarda el último barrido, los recortes, revisiones y errores en el dispositivo. Borrar los datos del sitio elimina esa información. Exporta el CSV antes de elegir Nuevo. No se requieren cuentas ni claves. No ejecutes barridos paralelos en varias pestañas.

engine.js es un trabajador web. Busca regiones cuadradas solapadas por recursión, con factor 0,64 entre escalas y lado mínimo de 18 píxeles. Límites de análisis de 256, 384 o 640 px en el lado mayor, sin ampliar imágenes pequeñas. Utiliza la vista publicada y tres fotogramas por video (15 %, 50 % y 85 %). La disponibilidad depende de los servidores, los permisos CORS y el códec del navegador. El proceso consume red y almacenamiento local. Los fallos se cuentan aparte y se pueden reintentar.

- Geometría compara contrastes a lo largo de plantillas geométricas en varias orientaciones.
- Color cuantifica en 512 intervalos RGB y busca concentraciones locales de tonos saturados poco comunes en la misma imagen.
- Pareidolia compara simetría y contrastes de una disposición facial frontal en cuatro orientaciones. Es un detector heurístico de semejanzas.
- Se conserva la coincidencia más alta por familia e imagen o fotograma con índice mínimo 40. El umbral del panel solo cambia la vista. Los valores no están calibrados como probabilidades. No permite concluir origen artificial ni novedad científica.

El CSV incluye los candidatos de todos los filtros, coordenadas desde la esquina superior izquierda en la imagen de análisis y decisiones humanas. Las etiquetas manuales conservan la clasificación automática. Las capturas y preferencias no se sincronizan con Windows. Pruebas del motor con Node mediante node regression.cjs.

## Fase 4 · Búsqueda dirigida

Antes de iniciar, elige exploración general, geometría, color específico, color inusual o pareidolias. Los ajustes del objetivo se conservan al reanudar. Para cambiarlo exporta el CSV y pulsa Nuevo. No se recalculan los resultados históricos.

Geometría admite círculos, cuadrados (Cuadrilátero), triángulos, rectángulos, elipses y hexágonos. Son plantillas de proporciones y ángulos discretos. El modo dirigido permite aislar una plantilla aunque otra tenga mayor puntuación. Pareidolias evalúa 0°, 90°, 180° y 270°.

En Color específico, la tolerancia se expresa como distancia euclídea entre tripletas RGB de 8 bits. El índice se calcula redondeando 100 por la raíz cuadrada de la proporción de píxeles coincidentes en la ventana, con tope de 99. Un índice mínimo de 60 corresponde aproximadamente a un 36 % de cobertura. Para probarlo selecciona Marte, #ba9074, tolerancia 55 y profundidad normal.

## Fase 5 · [Exploración con IA](https://hackenmate.github.io/ARGOS/#ia)

La pestaña IA incluye un índice de partida de 487 vistas. Ampliar índice procesa las vistas pendientes de la colección seleccionada con un trabajador local. Pausa al terminar la vista actual o tras cinco errores consecutivos. Para continuar selecciona la misma colección y reanuda. El índice ampliado usa IndexedDB. La cobertura se calcula con entradas indexadas, no con el total de filas del catálogo. Se utiliza la portada en el caso de los videos.

- Representación de 304 números por vista. MobileNet V1 0.25 a 224 px extrae 256 rasgos. Se concatenan con 48 valores RGB de una cuadrícula de 4 por 4 ponderada por 0,43 y se normaliza el vector. Modelo y TensorFlow.js se sirven desde Pages. Consulta ai/NOTICE.txt.
- Anomalías. Distancia coseno media a los cinco vecinos más cercanos dentro de cada colección, con una muestra determinista de hasta 128 vecinos potenciales por colección. El percentil compara esas distancias en la selección. Se marcan rarezas visuales relativas, incluidas ilustraciones, rótulos y errores de captura.
- Referencia. Compara por coseno una imagen del catálogo o un archivo local JPG, PNG o WebP de hasta 30 MB. Las referencias locales se procesan en memoria. Al usar una entrada del catálogo se excluye esa entrada de los resultados.
- Preferencias. Regresión de núcleo exponencial sobre hasta 256 ejemplos revisados. Los votos explícitos de IA prevalecen sobre la mayoría de guardados y descartados de Barrido para la misma entrada. Cada resultado excluye su propio voto del ajuste. La afinidad modifica el orden hasta 24 puntos sin cambiar la similitud o rareza mostrada. Desmarca la personalización para comparar con el orden base. Los pesos de MobileNet permanecen fijos.
- Los votos se conservan en localStorage, separados del índice visual. Borrar votos de IA mantiene las revisiones de Barrido. Los datos del navegador no se sincronizan entre dispositivos. Abrir una imagen externa puede solicitar contenido a NASA o ESA/Webb. Ninguna referencia local se envía a sus servidores.
- Pruebas automatizadas: node ai-tests.cjs y node regression.cjs. Para el desarrollo usa HTTP local, no file://. El ejecutable Windows continúa siendo el recopilador independiente.

## Fase 6 · [Laboratorio visual](https://hackenmate.github.io/ARGOS/#laboratorio)

El visor permite enviar una imagen con Analizar. Desde Barrido, Laboratorio carga el recorte y conserva el instante si procede de un video. Cambiar permite elegir una vista del catálogo o un archivo local. Los archivos locales se procesan en este dispositivo.

- Segmentación conecta vecinos por similitud RGB y adapta el límite de unión al tamaño y contraste de cada componente. Extrae regiones visuales sin asignar clases o identidades. Agrupa fondo y objetos cuando el contraste es bajo. La tira muestra hasta 60 componentes.
- Fragmentos compara una región rectangular de A con ventanas de B a seis escalas, entre 0,5 y 2 veces su tamaño. Usa una cuadrícula RGB de 14 × 14, compensación parcial del brillo y refinamiento local. La puntuación es 100 × exp(−RMSE/60). No corresponde a probabilidad. Arrastra sobre A para cambiar el recorte.
- Cambios temporales requiere cuadrículas iguales y encuadres alineados. El ejemplo usa NASA GIBS, Terra/MODIS Corrected Reflectance True Color, 18 de agosto de 2004 y 23 de agosto de 2025. WMS 1.3.0, EPSG:4326, BBOX 43.3,57.5,46.9,62.0, 800 × 896. Los enlaces bajo cada imagen abren la consulta original. El motor suaviza cada canal con el píxel y sus cuatro vecinos, calcula la diferencia cuadrática media entre canales y compara su raíz con el umbral. Se excluye un píxel exterior. El porcentaje cuantifica diferencias visibles y puede incluir atmósfera o iluminación. No calcula superficie ni atribuye causas. Otras fuentes necesitan confirmación de encuadre y no se registran automáticamente.
- Los expedientes locales en IndexedDB conservan las vistas analizadas de hasta 512 px con y sin marcas, identificadores y fuentes, notas, estado, recuadros y máscara por tramos cuando corresponde. La referencia de coordenadas es A en segmentación y B en fragmentos o cambios. El centroide geográfico se aproxima a partir de la extensión conocida del ejemplo. Para otras imágenes se pueden aportar coordenadas manuales con fuente. Exporta JSON antes de borrar los datos locales. La exportación incluye archivos locales reducidos y las notas que escribas.

Pruebas del laboratorio con Node mediante node lab-tests.cjs.

### Fase 7 · Atlas planetario

Abre `#atlas`. Busca por grados decimales, con norte y este positivos. El zoom amplía un mosaico fijo. La Tierra usa Blue Marble de NASA GIBS. Los mosaicos de NASA Trek son Mars Viking MDIM21 y LRO WAC v02, nivel 1. El marcador dorado recupera el par incluido.

- Tierra · Mar de Aral, MODIS Terra. Para otros puntos se solicita una ventana de 2° a NASA GIBS y se envían coordenadas y fechas. Depende de conexión y cobertura.
- Marte · [PIA12219](https://science.nasa.gov/photojournal/twelve-meter-wide-crater-excavates-ice-on-mars/), dos recortes de HiRISE.
- Luna · [LROC](https://lroc.im-ldi.com/images/770), recortes de M183689789L y M1129645568L, NASA/GSFC/Arizona State University. Coordenadas del destello.

El detector compara píxeles de los encuadres suministrados con umbral RGB 40 y agrupa regiones. No corrige desplazamientos, iluminación, nubosidad ni perspectiva. La posición planetaria identifica el sitio. Solo el recorte terrestre permite estimar coordenadas por región. Revisa las señales en Laboratorio antes de guardar un expediente.

### Fase 8 · Exploración autónoma

Abre `?modo=auto#atlas` o activa Exploración autónoma desde Atlas. Se ejecutan seis barridos en el navegador mientras la página esté abierta sobre las imágenes incluidas, sin descargar el archivo completo. No hay rastreo periódico externo.

- Tierra global, 32 × 16. NASA GIBS WMS EPSG:4326, MODIS_Terra_CorrectedReflectance_TrueColor, 4096 × 2048. Se comparan 2004-08-18 con 2025-08-23 y 2004-08-22 con 2025-08-27. Se exige diferencia RMS superior a 40 tras promediar cinco píxeles, con producto escalar positivo entre ambos vectores de cambio. Se omiten centros RGB de suma menor que 42 o mínimo mayor que 165, y bordes horizontales de franjas negras. Mínimo exploratorio de 20 % de píxeles comunes. La puntuación es el porcentaje que cumple ambos criterios sobre los válidos. La revisión individual de cada par usa el detector estándar sin filtro. Las nubes pueden dominar.
- Marte y Luna globales, 32 × 16. Desviación absoluta de la textura media (laplaciano del canal verde dividido entre cuatro) frente a la mediana del vecindario 5 × 5. Una sola época por mapa.
- Tres sitios históricos, 8 × 8 por par. Se comparan los recortes de la fase 7. En la Luna y Marte se conserva la ubicación del sitio, no una estimación por píxel.
- Escala relativa por mapa saturada alrededor del percentil 95. La trama diagonal indica cobertura insuficiente. Cada celda puede inspeccionarse. La banda muestra hasta 16 prioridades. Los scores no son probabilidades de descubrimiento.

Ejecuta `node atlas-tests.cjs` para probar el motor.

### Fase 9 · Observatorio

Abre `#observatorio` o entra por Atlas → Observatorio. El flujo de Pages ejecuta la recopilación en cada publicación, manualmente y cada seis horas (03:19, 09:19, 15:19 y 21:19 UTC). El horario es aproximado y depende de GitHub Actions. No requiere un navegador activo.

- [NOAA GOES-19 GeoColor](https://cdn.star.nesdis.noaa.gov/GOES19/ABI/FD/GEOCOLOR/), NASA GIBS VIIRS NOAA-20 diario y [NOAA GOES-19 SUVI](https://services.swpc.noaa.gov/products/animations/suvi-primary-171.json) 171 y 304 Å. Se elige la captura disponible más reciente por serie. Al iniciar se intenta recuperar un par.
- Validación de dimensiones, formato, contraste y cobertura. Deduplicación por fecha y SHA-256. Se publican hasta 12 imágenes por serie, sus enlaces de origen y el informe observations/latest.json. El historial se restaura con Actions Cache. Si se pierde la caché se reconstruyen pares recientes. No es un archivo permanente.
- El servidor compara los dos últimos cuadros por serie a 512 px de ancho, con diferencia RGB RMS superior a 40 sobre el disco interior o los píxeles con señal de VIIRS. Las celdas de 32 px con menos de la mitad de datos válidos se omiten. El laboratorio permite una segunda revisión con su propio suavizado y máscara. Los cambios de brillo, perspectiva, nubes y rotación no equivalen a anomalías confirmadas.
- Prueba local con Python 3.12, Pillow y NumPy. Ejecuta `python monitor/test_collect.py` y `python monitor/collect.py`. Para servir la vista local copia monitor/ui.js y monitor/style.css al directorio raíz como hace Pages.

### Fase 10 · Archivo y alertas

La vista Observatorio mantiene una ventana de 12 capturas por serie. En cada ejecución con imágenes nuevas, monitor/archive.py guarda originales y manifest.json en un ZIP de la publicación mensual de GitHub Releases. Se verifica SHA-256 y no se sobrescriben lotes. El manifiesto contiene los datos del ciclo y la lista de hashes incluidos. El índice temporal en Actions Cache evita volver a empaquetar capturas. Si se borra esa caché pueden repetirse archivos en otro lote. La conservación depende de mantener las publicaciones y el repositorio. La acción requiere contents: write para subir los lotes.

Perseverance aporta imágenes de superficie con fecha de toma y LROC aporta imágenes publicadas con fecha editorial. Se consultan hasta seis candidatos por ciclo y se agregan hasta dos por catálogo. No se comparan escenas con encuadres desconocidos.

Las alertas de la Tierra y el Sol requieren seis fechas y hashes distintos. Se agrupan de dos en dos, del par más reciente al anterior. Una celda válida debe alcanzar en cada par el percentil 90, al menos 10 % de cambio y más de cinco puntos porcentuales sobre la mediana. La posición se refiere a la cuadrícula del sensor. La rotación, las nubes, las sombras y el movimiento aparente pueden generar alertas. Las alertas se muestran en el observatorio y en el resumen de Actions.

### Fase 11 · Revisitas

En Observatorio usa `?serie=repeat-moon#observatorio`, `?serie=repeat-mars#observatorio` o `?serie=repeat-recent#observatorio`. En cada ciclo se consulta el catálogo MSL de NASA y la serie de Chang’e 3 del archivo LROC. Para Curiosity se agrupan los soles 180–190 y, por separado, los 16 soles más recientes del manifiesto por estación, recorrido, cámara fija, encuadre, posición y vector de cámara. Se selecciona el grupo con más soles distintos por ventana. LROC se filtra por sitio, ancho y ángulo de incidencia de 40° a 56°. Las series son búsquedas acotadas y no cubren la superficie global.

Se usan hasta ocho fechas por serie. SIFT y RANSAC ajustan rotación, escala y traslación. Se exigen al menos 14 puntos concordantes, 40 % de consenso, distribución espacial y 74 % de solapamiento. Se extrae un área común, priorizando el terreno central en las cámaras del rover, y se normaliza el brillo entre los percentiles 2 y 98. En estas series se archivan recortes PNG de 512 × 512, con URL del original, hash original, referencia, transformación y ventana en el manifiesto. Créditos NASA/JPL-Caltech y NASA/GSFC/Arizona State University, LROC. Las fechas de toma son UTC en el manifiesto.

Se señalan celdas con cambios recurrentes en tres pares de fechas disjuntos según el criterio de fase 10. No demuestra que exista un objeto persistente. Sombras, polvo, diferencias de compresión y relieve pueden generar positivos. Si faltan seis capturas, solo se ofrece comparación de pares disponibles. Dependencia adicional de pruebas y procesamiento: opencv-python-headless.

### Fase 12 · Clasificación visual

En Observatorio, selecciona una serie y una categoría. La banda reúne recortes de las imágenes de esa serie. Al seleccionar uno se marca su posición en la foto y se puede abrir la segmentación del laboratorio. Desactiva los filtros para inspeccionar zonas descartadas. El recorte enviado al laboratorio conserva la fuente y su ventana en píxeles del análisis. La ampliación no aumenta la resolución original.

GitHub Actions ejecuta monitor/morphology.py sobre todas las series de la ventana del observatorio. Las reglas de visión clásica proponen texturas irregulares, polígonos, arcos, motivos periódicos, configuraciones parecidas a una cara o ternas de rectángulos alineados con separación regular. Este último patrón es solo una pista para revisar un posible objeto artificial. Un cráter puede ser circular y una huella puede parecer terreno. Las clases son hipótesis por región, pueden solaparse y no prueban procedencia. Se retienen hasta diez propuestas por categoría e imagen, tras eliminar solapamientos de la misma clase.

Los filtros aproximan zonas oscuras y pendientes de luminancia de baja frecuencia. No reconstruyen elevaciones ni calculan iluminación solar. Pueden ocultar objetos reales. En revisitas se cuenta cuántos recortes de la misma posición superan 0,65 de correlación normalizada. Esto mide similitud, no detecciones repetidas de la clase. El informe observations/latest.json incluye las propuestas y los lotes nuevos las guardan en manifest.json. Los archivos publicados antes de la fase 12 no se modifican.
Pruebas con fondos uniformes, formas, manchas, pendientes y franjas en python monitor/test_morphology.py.

### Fase 13 · Relieve y luz solar

Abre `?terreno=moon#relieve`, `?terreno=mars#relieve` o `?terreno=earth#relieve`. Acceso también desde Atlas y Observatorio. Los cálculos se ejecutan localmente en un Worker. La vista 3D utiliza 130 050 triángulos, proyección ortográfica, contraste realzado y profundidad por píxel. La escala vertical y la cámara no alteran las sombras calculadas.

Cada JSON de terrain incluye URLs de las fuentes y metadatos de la ventana (columna, fila, ancho, alto). Para regenerar, leer la ventana del DEM, promediar bloques de 2×2 y redondear (altura en metros menos base) / unit al entero uint16 little-endian más cercano, en orden de filas y Base64. Las fotos orbitales en gris se promedian sobre las mismas celdas y se guardan como uint8 Base64. No hay huecos en las ventanas. Los ángulos centrales proceden de las consultas Horizons enlazadas, con tiempos UTC aproximados al centro de cada adquisición.

- Luna · LRO NAC CHANGE3, NASA/GSFC/ASU, DTM y ortofoto M1144922100 de 5 m, malla de 10 m.
- Marte · Mars Express HRSC H4235_0001 DA4 (50 m) y ND4 (12,5 m), ESA/DLR/FU Berlin, malla de 100 m. Región de Gale, sin correspondencia píxel a píxel con cámaras de Curiosity.
- Arequipa · Misti, modelo de superficie Copernicus GLO-30. Contains modified Copernicus DEM data (2021), © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA. All rights reserved. Solo simulación.

La iluminación usa normales de diferencias centrales y visibilidad por marcha de rayos con interpolación bilineal. El Sol se aproxima como fuente puntual y el terreno como plano local. El filtro solo se habilita con los ángulos de referencia. Se revisan celdas de 16×16 con desviación de brillo ≥5 y al menos ocho píxeles oscuros (por debajo de la media menos el máximo entre 6 y una desviación). Se pueden apartar si la variación simulada es ≥0,025, la correlación es ≥0,65 y al menos el 65 % de esos puntos cae por debajo de la media simulada menos 0,65 desviaciones. Es una clasificación de contraste de relieve, no un inventario de objetos. El efecto de sombras proyectadas se comunica aparte. Ejecuta `node terrain/tests.cjs`.
