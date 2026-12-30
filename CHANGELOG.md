# Versiones de NuestrApp

El número se cambia en `package.json` con cada publicación que trae cambios
(`npm version 3.3.0 --no-git-tag-version`) y la app lo muestra al final del inicio.

- El segundo número sube con cada función nueva; el tercero, con cada corrección.
- La actualización diaria de precios no cambia el número.

## 3.7.1
- Buscar perfume muestra los códigos, nombres y precios de parfums.cl, que se actualizan a diario.
- Al crear un pedido se puede buscar el código con o sin guion y se reconoce el tamaño en más productos.

## 3.7.0
- Perfumes: la ganancia descuenta el costo de todo lo que falta cobrar.
- Cada pedido avanza por etapas (por comprar, comprado, entregado) y el pago va aparte.
- El ingreso queda en el mes en que pagan, una sola vez, y se quita si se desmarca o se elimina el pedido.
- La cantidad cero se guarda y marca el perfume como agotado.
- La fecha de los pedidos nuevos es correcta también de noche.
- Pestañas para las cuatro pantallas y búsqueda por nombre, marca o código.

## 3.6.0
- Gastos e ingresos que se repiten: se eligen una vez y se agregan solos cada mes, con las cuotas avanzadas.
- Botón "Ya le pagué a Carlos" para marcar Juntos y Cobros como pagados, con aviso a Carlos.
- Copiar el mes pasado y cargar la plantilla ya no repiten lo que está en el mes.
- Se quita la pantalla Plantilla, que no tenía acceso ni efecto en los registros.

## 3.5.0
- Sección Supermercado: lista compartida de lo que falta por comprar.

## 3.4.0
- Katherine ve el total a pagar a Carlos (Juntos más Cobros) en Inicio, Juntos y Cobros.
- Ese total ya no cuenta lo de Juntos que está pagado.

## 3.3.0
- Se quitan Nuevo hogar y Estados de cuenta.

## 3.2.0
- Número de versión al final del inicio, con botón para buscar actualizaciones.

## 3.1.0
- El sueldo se agrega solo cada mes, como recibido.
- Las versiones nuevas se descargan al abrir la app.

## 3.0.0
- Rediseño completo, en modo claro y oscuro.
- Logo nuevo.
- La contraseña se pide una sola vez por dispositivo.
