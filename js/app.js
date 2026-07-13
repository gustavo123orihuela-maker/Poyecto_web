window.addEventListener('load', () => {
  let scene, camera, renderer;
  let moveForward = false, moveBackward = false, moveLeft = false, moveRight = false;
  
  const velocity = new THREE.Vector3();
  const direction = new THREE.Vector3();
  const frontVector = new THREE.Vector3();
  const sideVector = new THREE.Vector3();
  
  let prevTime = performance.now();
  let mouseX = 0, mouseY = 0;

  // ==========================================================
  // NUEVO: Estado del sistema de interacción con paneles
  // ==========================================================
  const raycaster = new THREE.Raycaster();
  const interactivePanels = []; // { id, title, hitMeshes: [board, textMesh] }
  let panelIdCounter = 0;
  const INTERACTION_MAX_DISTANCE = 8; // distancia máxima (unidades) para poder interactuar
  let currentHoverPanel = null;
  let modalOpen = false;

  // 1. Inicializar Escena y Renderizado Premium
  const container = document.getElementById('canvas-container');
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xbadaff); // Cielo más vivo
  scene.fog = new THREE.FogExp2(0xbadaff, 0.012);

  camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.position.set(0, 2.5, 16); // Posición inicial de observación
  camera.rotation.order = 'YXZ';

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap; // Sombras suaves de alta calidad
  container.appendChild(renderer.domElement);

  // 2. Iluminación Avanzada (Resalta texturas y productos)
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.65);
  scene.add(ambientLight);

  const sunLight = new THREE.DirectionalLight(0xfff6e0, 1.3);
  sunLight.position.set(30, 50, 20);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  scene.add(sunLight);

  // 3. Suelo de Tablero Verde (Patrón exacto de la competencia)
  const size = 200;
  const divisions = 80;
  const geometry = new THREE.PlaneGeometry(size, size, divisions, divisions);
  geometry.rotateX(-Math.PI / 2);

  const position = geometry.attributes.position;
  const colors = [];
  for (let i = 0; i < position.count; i++) {
    const x = Math.floor(position.getX(i) / 2.5);
    const z = Math.floor(position.getZ(i) / 2.5);
    if ((x + z) % 2 === 0) {
      colors.push(0.20, 0.42, 0.20); // Verde Oscuro
    } else {
      colors.push(0.30, 0.55, 0.25); // Verde Claro
    }
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  const terrain = new THREE.Mesh(geometry, terrainMat);
  terrain.receiveShadow = true;
  scene.add(terrain);

  // --- Creador de Paneles Informativos (Cuadros de Texto Señalados en Rojo) ---
  function createInfoPanel(titleText, descText, x, y, z, rotY, isLarge = false, modalText = '', modalImage = '') {
    const panelGroup = new THREE.Group();
    const panelId = `panel-${panelIdCounter++}`; // NUEVO: id único para guardar contenido editable

    // Marco/Fondo de Madera del panel
    const width = isLarge ? 4.5 : 3.0;
    const height = isLarge ? 2.2 : 1.6;
    const boardGeo = new THREE.BoxGeometry(width, height, 0.15);
    const boardMat = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.8 });
    const board = new THREE.Mesh(boardGeo, boardMat);
    board.castShadow = true;
    panelGroup.add(board);

    // Postes de soporte al suelo
    const legGeo = new THREE.CylinderGeometry(0.06, 0.06, 3);
    const legMat = new THREE.MeshStandardMaterial({ color: 0x442a18 });
    const legL = new THREE.Mesh(legGeo, legMat);
    legL.position.set(-width/2 + 0.2, -1.2, 0);
    const legR = legL.clone();
    legR.position.x = width/2 - 0.2;
    panelGroup.add(legL, legR);

    // Simulación de Texto mediante Canvas Dinámico (Muestra títulos reales)
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    
    // Fondo del pergamino interno
    ctx.fillStyle = '#6e472b';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#dfb76c';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 492, 236);

    // Texto del Título
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(titleText, 256, 50);

    // Texto de Descripción (Líneas simuladas de información técnica)
    ctx.fillStyle = '#e2cbb4';
    ctx.font = '16px sans-serif';
    ctx.fillText(descText, 256, 110);
    ctx.fillText("Artesanía ancestral con identidad cultural.", 256, 145);
    ctx.fillText("Proyecto interactivo de Exhibición Virtual.", 256, 180);

    const texture = new THREE.CanvasTexture(canvas);
    const textGeo = new THREE.PlaneGeometry(width - 0.3, height - 0.3);
    const textMat = new THREE.MeshBasicMaterial({ map: texture });
    const textMesh = new THREE.Mesh(textGeo, textMat);
    textMesh.position.z = 0.09; // Ligeramente al frente del panel
    panelGroup.add(textMesh);

    panelGroup.position.set(x, y, z);
    panelGroup.rotation.y = rotY;
    scene.add(panelGroup);

    // NUEVO: Registrar este panel como interactivo (clic cerca = ver texto e imagen)
    board.userData.panelId = panelId;
    textMesh.userData.panelId = panelId;
    interactivePanels.push({
      id: panelId,
      title: titleText,
      text: modalText,
      image: modalImage,
      hitMeshes: [board, textMesh]
    });
  }

  // --- Creador de Productos y Estantes (Círculos Azules) ---
  function addProductsInside(hutGroup, type, scale) {
    // 1. El Estante / Mesa de Exhibición
    const tableGroup = new THREE.Group();
    const topGeo = new THREE.BoxGeometry(3 * scale, 0.1, 1.2 * scale);
    const tableMat = new THREE.MeshStandardMaterial({ color: 0x422815, roughness: 0.7 });
    const top = new THREE.Mesh(topGeo, tableMat);
    top.position.y = 0.8;
    top.castShadow = true;
    top.receiveShadow = true;
    tableGroup.add(top);

    const legGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.8);
    for(let i = 0; i < 4; i++) {
      const leg = new THREE.Mesh(legGeo, tableMat);
      leg.position.set(
        (i < 2 ? 1.3 : -1.3) * scale,
        0.4,
        (i % 2 === 0 ? 0.4 : -0.4) * scale
      );
      leg.castShadow = true;
      tableGroup.add(leg);
    }
    tableGroup.position.set(0, 0, 0);
    hutGroup.add(tableGroup);

    // 2. Insertar Productos específicos según la temática del letrero
    if (type === "ceramica") {
      // Vasijas de arcilla (Recreación geométrica)
      const potGeo = new THREE.CylinderGeometry(0.2, 0.35, 0.5, 8);
      const potMat = new THREE.MeshStandardMaterial({ color: 0xa0522d, roughness: 0.6 }); // Color terracota
      
      const pot1 = new THREE.Mesh(potGeo, potMat);
      pot1.position.set(-0.6, 0.85, 0);
      pot1.castShadow = true;

      const pot2 = pot1.clone();
      pot2.scale.set(1.3, 1.4, 1.3);
      pot2.position.set(0.4, 0.85, 0.2);

      tableGroup.add(pot1, pot2);
    } 
    else if (type === "coronas") {
      // Coronas plumajes (Toros y cilindros de colores vivos de la selva)
      const baseGeo = new THREE.TorusGeometry(0.25, 0.05, 6, 12);
      const baseMat = new THREE.MeshStandardMaterial({ color: 0xccaa44 });
      const crown = new THREE.Mesh(baseGeo, baseMat);
      crown.rotation.x = Math.PI / 2;
      crown.position.set(0, 1.0, 0);

      // Simular plumas con conos de colores vivos
      const featherGeo = new THREE.ConeGeometry(0.04, 0.4, 4);
      const colorsArr = [0xff0000, 0x0000ff, 0xffff00, 0x00ff00];
      for(let i = 0; i < 6; i++) {
        const featherMat = new THREE.MeshStandardMaterial({ color: colorsArr[i % 4] });
        const feather = new THREE.Mesh(featherGeo, featherMat);
        feather.position.set(Math.sin(i)*0.2, 1.15, Math.cos(i)*0.2);
        feather.rotation.z = (i - 2.5) * 0.2;
        tableGroup.add(feather);
      }
      tableGroup.add(crown);
    }
    else if (type === "cesteria") {
      // Canastas de Tamshi
      const basketGeo = new THREE.CylinderGeometry(0.35, 0.25, 0.4, 10);
      const basketMat = new THREE.MeshStandardMaterial({ color: 0xd2b48c, roughness: 1.0 }); // Trenzado claro
      const basket = new THREE.Mesh(basketGeo, basketMat);
      basket.position.set(-0.2, 1.0, 0);
      basket.castShadow = true;
      tableGroup.add(basket);
    }
    else if (type === "tienda") {
      // Estante central multinivel con varios objetos sagrados mixtos
      top.position.y = 0.5;
      const top2 = top.clone(); top2.position.y = 1.1;
      const top3 = top.clone(); top3.position.y = 1.7;
      tableGroup.add(top2, top3);
    }
  }

  // 4. Función de Construcción de Choza Estilizada
  function createHut(x, z, scale = 1, type = "", title = "") {
    const hutGroup = new THREE.Group();

    // Paredes de caña de bambú detallada (Cilindro con divisiones visibles)
    const wallGeo = new THREE.CylinderGeometry(3 * scale, 3.1 * scale, 2.8 * scale, 12, 1, true);
    const wallMat = new THREE.MeshStandardMaterial({ color: 0xdfb882, roughness: 0.75, wireframe: false });
    const walls = new THREE.Mesh(wallGeo, wallMat);
    walls.position.y = (2.8 * scale) / 2;
    walls.castShadow = true;
    walls.receiveShadow = true;
    hutGroup.add(walls);

    // Techo cónico texturizado con líneas para simular paja real de la selva
    const roofGeo = new THREE.ConeGeometry(3.9 * scale, 3.4 * scale, 16, 4);
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x7c5432, roughness: 1.0, flatShading: true });
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = (2.8 * scale) + (3.4 * scale) / 2 - 0.2;
    roof.castShadow = true;
    hutGroup.add(roof);

    // Letreros principales superiores pegados a la paja
    if (title !== "") {
      const signGeo = new THREE.BoxGeometry(3.2, 0.7, 0.1);
      const signMat = new THREE.MeshStandardMaterial({ color: 0x3d2211, roughness: 0.9 });
      const sign = new THREE.Mesh(signGeo, signMat);
      sign.position.set(0, 3.7 * scale, 2.8 * scale);
      
      // Mini canvas para el letrero de la cabaña
      const c = document.createElement('canvas'); c.width = 256; c.height = 64;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#3d2211'; ctx.fillRect(0,0,256,64);
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign='center';
      ctx.fillText(title, 128, 38);
      sign.material.map = new THREE.CanvasTexture(c);

      hutGroup.add(sign);
    }

    // Agregar productos interactivos en el interior de los círculos azules
    if (type !== "") {
      addProductsInside(hutGroup, type, scale);
    }

    hutGroup.position.set(x, 0, z);
    scene.add(hutGroup);
  }

  // 5. Despliegue de Elementos Idéntico al Plano de la Competencia
  // Cabaña Principal Centro
  createHut(0, 0, 1.4, "tienda", "TIENDA VIRTUAL");
  createInfoPanel("Tienda Virtual de", "PRODUCTOS ASHÁNINKAS", 0, 1.5, 5, 0, true,
    "El patrón geométrico escalonado en negro representa el kené (diseños sagrados) que emula los ríos de la Amazonía o la silueta de la serpiente, símbolo de sabiduría y protección médica; los flecos sueltos en la base imitan el fluir del agua y actúan como un amuleto en movimiento para espantar las malas energías; y su paleta de colores donde el blanco evoca la pureza, el negro la fuerza de la tierra y el rojo (inspirado en el achiote) la energía vital, condensa la cosmovisión y la identidad de la comunidad Asháninka.",
    "imagenes/Chaquiras.jpeg");

  // Sector Izquierdo
  createHut(-11, 2, 1.0, "ceramica", "Cerámica");
  createInfoPanel("Tallados en madera", "Natural", -11, 1.2, 5.5, 0.3, false,
    "Son crónicas de su identidad y cosmovisión. El panel central narra una escena de caza ritual con arco y flecha, rodeado de símbolos de poder como el jaguar y postes ceremoniales adornados con plumas de guacamayo y cráneos de animales que representan su estricto respeto y conexión espiritual con los guardianes del bosque, reflejando su profunda relación de reciprocidad con la naturaleza de la Amazonía peruana.",
    "imagenes/Tallados_en_madera.jpeg");

  createHut(-7, -7, 0.9, "coronas", "Coronas");
  createInfoPanel("Coronas Ceremoniales", "(Jamarinten)", -4.5, 1.2, -4, -0.5, false,
    "Es un emblema sagrado de rango, autoridad y profunda conexión espiritual para los líderes (lonkos) o guerreros de las comunidades indígenas amazónicas. Fabricado meticulosamente con plumas de aves vibrantes (frecuentemente guacamayos) para simbolizar el dominio sobre el aire y la fuerza vital de la selva, la corona se complementa con poderosos cráneos de animales pequeños y dientes de jaguar, que representan la ferocidad y el poder terrenal, mientras que el intrincado tejido con mostacillas y el caparazón central integran los kené (diseños geométricos) que trazan ríos o caminos ancestrales, actuando no solo como una distinción social, sino como un escudo de protección espiritual en rituales y asambleas.",
    "imagenes/Corona.jpeg");

  // Sector Derecho
  createHut(10, 3, 1.0, "cesteria", "Cestería");
  createInfoPanel("Cushmas", "Nativas", 6, 1.2, 6, -0.2, false,
    "El diseño de sus líneas y franjas verticales indica tradicionalmente que pertenece al vestuario de una mujer (a diferencia de las líneas horizontales usadas por los varones). Teñida con cortezas y arcillas naturales para obtener sus tonos marrones, la túnica se complementa con la iconografía geométrica del kené, la cual decora tanto el tejido como la bisutería de mostacillas (los aretes y las pulseras expuestas), actuando no solo como un elemento estético de distinción comunitaria, sino también como un escudo de protección espiritual y una conexión directa con la biodiversidad y los seres sagrados del bosque amazónico.",
    "imagenes/Cushmas.jpeg");


  createInfoPanel("Bisutería en Semillas", "Tsarato", 13, 1.2, 5, -0.4, false,
    "El Tsarato no es un simple adorno, sino un poderoso escudo espiritual y un símbolo de identidad que se lleva cruzado sobre el pecho para proteger al portador contra las malas energías, las enfermedades y los malos espíritus de la selva. Tradicionalmente elaborado con semillas locales como el huayruro, representa una conexión profunda y armónica con la Madre Naturaleza, donde cada elemento aporta la fuerza de la selva; además, sus tejidos geométricos y colores reflejan la dualidad del mundo amazónico, el respeto por sus ancestros y el estatus social o rol de quien lo viste dentro de la comunidad.",
    "imagenes/Tsarato.jpeg");

  createHut(13, -5, 1.0, "Bisutería en Semillas", "Ikeni");
  createInfoPanel("La Cushma Asháninka", "Textilería Tradicional", 11, 1.2, -1, -0.8, false,
    "Este collar representa una profunda conexión y armonía con la Madre Naturaleza, ya que está elaborado recolectando los frutos de la propia selva. Las semillas grandes, rojas y negras que dominan el diseño son huayruros ,los cuales poseen un gran valor místico como un poderoso escudo protector contra las malas energías, la envidia y el 'mal de ojo'. Además, la combinación del rojo vivo con las manchas negras simboliza la dualidad y el equilibrio del mundo amazónico: el día y la noche, la vida y los misterios o peligros que habitan en el bosque, convirtiendo a la pieza en un amuleto de fuerza, identidad y buena fortuna para quien lo lleva.",
    "imagenes/Ikeni.jpeg");

  // Bosque perimetral estilizado (Árboles de fondo)
  const trunkGeo = new THREE.CylinderGeometry(0.15, 0.3, 3.5);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3222 });
  const leavesGeo = new THREE.SphereGeometry(2.2, 5, 5);
  const leavesMat = new THREE.MeshStandardMaterial({ color: 0x335c22, roughness: 0.9, flatShading: true });

  for (let i = 0; i < 55; i++) {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(trunkGeo, trunkMat); trunk.position.y = 1.75;
    const leaves = new THREE.Mesh(leavesGeo, leavesMat); leaves.position.y = 4.2;
    tree.add(trunk, leaves);

    const angle = Math.random() * Math.PI * 2;
    const radius = 38 + Math.random() * 15;
    tree.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
    scene.add(tree);
  }

  // ==========================================================
  // NUEVO: Sistema de interacción con paneles
  // (mirar de cerca + clic -> ver texto e imagen)
  // ==========================================================

  // Revisa si el jugador está mirando un panel interactivo dentro del rango de distancia
  function checkPanelHover() {
    raycaster.setFromCamera({ x: 0, y: 0 }, camera); // Rayo desde el centro de pantalla (la retícula)
    const allHitMeshes = interactivePanels.flatMap(p => p.hitMeshes);
    const intersects = raycaster.intersectObjects(allHitMeshes, false);

    if (intersects.length > 0 && intersects[0].distance <= INTERACTION_MAX_DISTANCE) {
      const hitMesh = intersects[0].object;
      currentHoverPanel = interactivePanels.find(p => p.hitMeshes.includes(hitMesh)) || null;
    } else {
      currentHoverPanel = null;
    }

    updateInteractionUI();
  }

  // Actualiza la retícula y el texto de ayuda según si hay un panel enfocado
  function updateInteractionUI() {
    const reticle = document.getElementById('reticle');
    const hint = document.getElementById('interact-hint');
    if (currentHoverPanel) {
      reticle.classList.add('reticle-active');
      hint.classList.add('visible');
    } else {
      reticle.classList.remove('reticle-active');
      hint.classList.remove('visible');
    }
  }

  // Abre el modal mostrando el contenido del panel seleccionado (texto e imagen ya vienen del código)
  function openPanelModal(panel) {
    modalOpen = true;

    document.getElementById('panelModalTitle').textContent = panel.title;

    const img = document.getElementById('panelModalImage');
    const emptyMsg = document.getElementById('panelModalEmpty');
    const textEl = document.getElementById('panelModalText');

    if (panel.image) {
      img.src = panel.image;
      img.style.display = 'block';
      img.onerror = () => { img.style.display = 'none'; };
    } else {
      img.style.display = 'none';
    }

    if (panel.text) {
      textEl.textContent = panel.text;
      textEl.style.display = 'block';
      emptyMsg.style.display = 'none';
    } else {
      textEl.style.display = 'none';
      emptyMsg.style.display = 'block';
    }

    const overlay = document.getElementById('panel-modal-overlay');
    overlay.classList.add('open');
  }

  // Cierra el modal y devuelve el control de cámara al jugador
  function closePanelModal() {
    document.getElementById('panel-modal-overlay').classList.remove('open');
    modalOpen = false;
    currentHoverPanel = null; // evita que el clic siga viendo un panel "enfocado" justo al cerrar
  }

  // --- Conectar botón de cerrar del modal ---
  document.getElementById('panelModalClose').addEventListener('click', (e) => {
    e.stopPropagation(); // sin esto, el mismo clic sigue subiendo y vuelve a abrir el modal
    closePanelModal();
  });

  // Clic en la escena: si se está mirando un panel dentro de rango, abrir su modal
  window.addEventListener('click', () => {
    if (modalOpen) return;
    if (currentHoverPanel) openPanelModal(currentHoverPanel);
  });

  // 6. Configuración de Controles en Primera Persona (FPS)
  const onKeyDown = (e) => {
    if (e.code === 'KeyW' || e.code === 'ArrowUp') moveForward = true;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') moveBackward = true;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') moveLeft = true;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') moveRight = true;
  };

  const onKeyUp = (e) => {
    if (e.code === 'KeyW' || e.code === 'ArrowUp') moveForward = false;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') moveBackward = false;
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') moveLeft = false;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') moveRight = false;
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  window.addEventListener('mousemove', (e) => {
    if (modalOpen) return; // NUEVO: no mover la cámara mientras el modal está abierto
    mouseX = (e.clientX - window.innerWidth / 2) * 0.0025;
    mouseY = (e.clientY - window.innerHeight / 2) * 0.002;
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // 7. Loop de simulación y físicas estables de movimiento
  function animate() {
    requestAnimationFrame(animate);

    const time = performance.now();
    const delta = (time - prevTime) / 1000;

    // NUEVO: mientras el modal está abierto, la cámara y el movimiento se congelan
    if (!modalOpen) {
      velocity.x -= velocity.x * 10.0 * delta;
      velocity.z -= velocity.z * 10.0 * delta;

      frontVector.set(0, 0, -1).applyQuaternion(camera.quaternion);
      frontVector.y = 0; frontVector.normalize();

      sideVector.set(1, 0, 0).applyQuaternion(camera.quaternion);
      sideVector.y = 0; sideVector.normalize();

      direction.set(0, 0, 0);
      if (moveForward) direction.add(frontVector);
      if (moveBackward) direction.sub(frontVector);
      if (moveRight) direction.add(sideVector);
      if (moveLeft) direction.sub(sideVector);
      direction.normalize();

      const speed = 35.0;
      if (moveForward || moveBackward || moveLeft || moveRight) {
        velocity.addScaledVector(direction, speed * delta);
      }

      camera.position.addScaledVector(velocity, delta);
      camera.position.y = 2.3; // Altura fija ideal para ver los estantes

      camera.rotation.y = -mouseX;
      camera.rotation.x = -mouseY;

      checkPanelHover(); // NUEVO: revisar si se está mirando un panel interactivo
    }

    prevTime = time;
    renderer.render(scene, camera);
  }

  animate();
});