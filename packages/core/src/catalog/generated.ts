// GENERADO por scripts/codegen-catalog.ts desde messages.yaml. No editar a mano.
export const catalog = {
  "version": 1,
  "approved_by": "Cumplimiento (simulado para la hackathon)",
  "approved_at": "2026-11-29",
  "messages": {
    "MSG_GENERIC_ERROR": {
      "text": "Algo falló de nuestro lado. Intenta de nuevo en un momento.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "MSG_OFFLINE": {
      "text": "No tienes conexión. Cuando vuelva, seguimos.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "MSG_GUARD_DEFLECT": {
      "text": "Por seguridad no compartimos cómo funcionan nuestras verificaciones. Aquí ves qué necesitamos y en qué va todo.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "MSG_DEMO_BANNER": {
      "text": "Demo: todos los datos son ficticios.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "MSG_FILE_EMPTY": {
      "text": "Cuéntanos una vez de dónde viene tu plata y te ayudamos a que llegue sin frenos.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "MSG_FILE_TYPE_PICK": {
      "text": "¿De dónde viene esta plata?",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "MSG_FILE_EXTRACTING": {
      "text": "Estamos leyendo tu documento…",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "MSG_FILE_REVIEW": {
      "text": "Revisa que todo esté bien. Puedes corregir cualquier dato.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "MSG_FILE_FIELD_MISSING": {
      "text": "Complétalo tú",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "MSG_FILE_UNREADABLE": {
      "text": "No pudimos leer este documento. Prueba con una foto más clara o escribe los datos.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "MSG_FILE_VOICE_PROMPT": {
      "text": "Cuéntanos con tus palabras quién te manda la plata y para qué.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "MSG_FILE_VOICE_UNAVAILABLE": {
      "text": "No pudimos usar el micrófono. Puedes escribirlo aquí.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "MSG_FILE_SAVED": {
      "text": "Listo. {payer_name} quedó como contacto de confianza.",
      "fields": {
        "payer_name": "person_name"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "MSG_FILE_UNDER_REVIEW": {
      "text": "En revisión por Belo",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "MSG_PAYER_UNEXPECTED": {
      "text": "Te llegó un pago de {payer_name}. No está en tu expediente. ¿Lo conoces?",
      "fields": {
        "payer_name": "person_name"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "MSG_PAYER_ADDED": {
      "text": "Agregamos a {payer_name}. Belo lo revisará.",
      "fields": {
        "payer_name": "person_name"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "MSG_PAYER_UNKNOWN": {
      "text": "Si no conoces a quien te pagó, no muevas esa plata y escríbenos desde la app.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "HOLD_CAT_SOURCE_OF_FUNDS": {
      "text": "Verificación de origen de fondos",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "MSG_HOLD_SOURCE_OF_FUNDS": {
      "text": "Tu pago de {amount} está en verificación de origen de fondos. Es un paso normal y te decimos qué falta.",
      "fields": {
        "amount": "money"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "MSG_HOLD_DOCS_REQUIRED": {
      "text": "Para seguir necesitamos:",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "DOC_INVOICE_PERIOD": {
      "text": "Factura de {period} a {payer_name}",
      "fields": {
        "period": "period",
        "payer_name": "person_name"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "DOC_CONTRACT": {
      "text": "Contrato vigente con {payer_name}",
      "fields": {
        "payer_name": "person_name"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "DOC_PAYSLIP_PERIOD": {
      "text": "Desprendible de pago de {period}",
      "fields": {
        "period": "period"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "DOC_FAMILY_DECLARATION": {
      "text": "Declaración de quién te envía la plata y para qué",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "DOC_SALE_PROOF": {
      "text": "Comprobante de la venta (chat, publicación o recibo)",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "MSG_DOC_READING": {
      "text": "Estamos revisando que el documento cuadre con tu pago…",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "MSG_DOC_OK": {
      "text": "Todo cuadra. Ya puedes enviarlo.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "MSG_DOC_MISMATCH_AMOUNT": {
      "text": "El monto del documento ({doc_amount}) no coincide con el pago ({movement_amount}). ¿Es el documento correcto?",
      "fields": {
        "doc_amount": "money",
        "movement_amount": "money"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "MSG_DOC_MISMATCH_PERIOD": {
      "text": "El documento es de {doc_period} y el pago es de {movement_period}. ¿Es el correcto?",
      "fields": {
        "doc_period": "period",
        "movement_period": "period"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "MSG_DOC_MISMATCH_NAME": {
      "text": "El documento está a nombre de {doc_name} y el pago viene de {payer_name}. ¿Es el correcto?",
      "fields": {
        "doc_name": "person_name",
        "payer_name": "person_name"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "MSG_DOC_UNREADABLE": {
      "text": "No pudimos leer este documento. Prueba con una foto más clara.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "MSG_CASE_SENT": {
      "text": "Listo, lo recibimos. Una persona de Belo lo va a revisar.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "MSG_CASE_STEP_AWAITING_DOCS": {
      "text": "Falta documento",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "MSG_CASE_STEP_SUBMITTED": {
      "text": "Recibido",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "MSG_CASE_STEP_IN_REVIEW": {
      "text": "En revisión",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "MSG_CASE_MISSING_ITEM": {
      "text": "Falta: {doc_name}",
      "fields": {
        "doc_name": "doc_ref"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "MSG_CASE_STEP_RELEASED": {
      "text": "Liberado",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "MSG_CASE_STEP_REJECTED": {
      "text": "No aprobado",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "MSG_CASE_ETA": {
      "text": "Tiempo estimado: {eta}",
      "fields": {
        "eta": "duration"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "MSG_CASE_ELAPSED": {
      "text": "Tiempo transcurrido: {elapsed}",
      "fields": {
        "elapsed": "duration"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "MSG_CASE_RELEASED": {
      "text": "Tu plata está libre · {elapsed}",
      "fields": {
        "elapsed": "duration"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "MSG_NOTICE_FOOTER": {
      "text": "Belo nunca te pedirá datos ni códigos por mensaje.",
      "fields": {},
      "channels": [
        "in_app",
        "sms"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "MSG_NOTICES_EMPTY": {
      "text": "Aquí verás los avisos de Belo. Si te llega algo que dice ser de Belo y no está aquí, no es nuestro.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "MSG_PUSH_GENERIC": {
      "text": "Tienes un aviso nuevo en Belo. Ábrelo desde la app.",
      "fields": {},
      "channels": [
        "push"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "MSG_SMS_GENERIC": {
      "text": "Belo: tienes un aviso nuevo en la app. Código {notice_code}. Belo nunca te pedirá datos ni códigos por mensaje.",
      "fields": {
        "notice_code": "notice_code"
      },
      "channels": [
        "sms"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "MSG_NOTICE_CODE_LABEL": {
      "text": "Código de verificación: {notice_code}",
      "fields": {
        "notice_code": "notice_code"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "MSG_VERIFY_PROMPT": {
      "text": "Pega o dicta el mensaje que recibiste.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "MSG_VERIFY_GENUINE": {
      "text": "Sí, este aviso es de Belo. Lo enviamos el {sent_at}.",
      "fields": {
        "sent_at": "datetime"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "MSG_VERIFY_NOT_BELO": {
      "text": "No es de Belo. No respondas, no abras enlaces y no compartas códigos.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "MSG_VERIFY_CODE_BUT_MODIFIED": {
      "text": "El código es nuestro, pero el mensaje fue cambiado. No abras enlaces ni respondas.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "MSG_VERIFY_FLAGS_TITLE": {
      "text": "Por qué desconfiar de este mensaje:",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "FLAG_LINK": {
      "text": "Trae un enlace. Belo nunca te manda enlaces por mensaje.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "FLAG_URGENCY": {
      "text": "Te apura (\"hoy\", \"ya\", \"último aviso\"). Los estafadores usan el afán.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "FLAG_ASKS_CODE": {
      "text": "Te pide un código, clave o dato. Belo nunca te los pide.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "FLAG_ACCEPT_TRANSFER": {
      "text": "Te pide aceptar o devolver una transferencia.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "FLAG_THREAT_BLOCK": {
      "text": "Amenaza con bloquear tu cuenta o tu llave.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "FLAG_WHATSAPP": {
      "text": "Llega por WhatsApp a nombre de Belo. Belo no escribe por WhatsApp.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "FLAG_OFF_CHANNEL_CONTACT": {
      "text": "Te pide llamar o escribir a un número que no está en la app.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "TIP_OPEN_APP": {
      "text": "Si dudas, abre la app de Belo tú misma. Lo real siempre está en Avisos.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "TIP_NO_CODES": {
      "text": "No compartas códigos con nadie, aunque diga ser de Belo.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "TIP_NO_LINKS": {
      "text": "No abras enlaces de mensajes que dicen ser de Belo.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "MSG_SAVE_SUGGEST": {
      "text": "¿Apartas el {percent} % ({amount}) en tu Alcancía?",
      "fields": {
        "percent": "int",
        "amount": "money"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "MSG_SAVE_DONE": {
      "text": "Listo, apartaste {amount} en tu Alcancía.",
      "fields": {
        "amount": "money"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "MSG_SEND_TITLE": {
      "text": "Enviar a {beneficiary_first_name}",
      "fields": {
        "beneficiary_first_name": "person_name"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "MSG_SEND_QUOTE": {
      "text": "Envías {amount_usd}. {beneficiary_first_name} recibe aprox. {amount_ves}. Comisión: {fee}.",
      "fields": {
        "amount_usd": "money",
        "beneficiary_first_name": "person_name",
        "amount_ves": "money",
        "fee": "money"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "MSG_TRM_REFERENCE": {
      "text": "Referencia: TRM {trm} COP por USD del {trm_date} (dato público).",
      "fields": {
        "trm": "trm",
        "trm_date": "date"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "MSG_SIMULATED_BADGE": {
      "text": "Simulado",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "MSG_SEND_CONFIRM": {
      "text": "¿Confirmas el envío? Solo se hace si tú lo apruebas.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "MSG_SEND_DONE": {
      "text": "Enviado. {beneficiary_first_name} recibirá la plata.",
      "fields": {
        "beneficiary_first_name": "person_name"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "MSG_QUOTE_EXPIRED": {
      "text": "La cotización cambió. Te mostramos la nueva.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "MSG_INSUFFICIENT_FUNDS": {
      "text": "No tienes saldo suficiente para este envío.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "CARD_ON_THE_WAY": {
      "text": "Tu plata va en camino",
      "fields": {},
      "channels": [
        "in_app",
        "family_card"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "CARD_SENT": {
      "text": "Enviado",
      "fields": {},
      "channels": [
        "in_app",
        "family_card"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "CARD_FOOTER": {
      "text": "{sender_first_name} · {date}",
      "fields": {
        "sender_first_name": "person_name",
        "date": "date"
      },
      "channels": [
        "in_app",
        "family_card"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "MSG_HISTORY_TITLE": {
      "text": "Tus ingresos verificados",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F8"
    },
    "MSG_HISTORY_SUMMARY": {
      "text": "{months} meses de ingresos verificados",
      "fields": {
        "months": "int"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F8"
    },
    "MSG_HISTORY_MONTH_TOTAL": {
      "text": "{month}: {amount}",
      "fields": {
        "month": "period",
        "amount": "money"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F8"
    },
    "MSG_HISTORY_LINE_CLIENT": {
      "text": "{amount} de tu cliente",
      "fields": {
        "amount": "money"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F8"
    },
    "MSG_HISTORY_LINE_FAMILY": {
      "text": "{amount} de tu {relationship_label}",
      "fields": {
        "amount": "money",
        "relationship_label": "relationship_label"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F8"
    },
    "MSG_HISTORY_LINE_SALE": {
      "text": "{amount} en ventas",
      "fields": {
        "amount": "money"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F8"
    },
    "MSG_HISTORY_LINE_SALARY": {
      "text": "{amount} de salario",
      "fields": {
        "amount": "money"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F8"
    },
    "MSG_HISTORY_EMPTY": {
      "text": "Cuando tu plata pase por tu expediente, aquí verás tu historial.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F8"
    },
    "MSG_HISTORY_NOTE": {
      "text": "Solo incluye ingresos que registraste en tu expediente y que ya están disponibles.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F8"
    },
    "UI_APP_NAME": {
      "text": "Plata Clara",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_TAB_HOME": {
      "text": "Inicio",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_TAB_FILE": {
      "text": "Expediente",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_TAB_NOTICES": {
      "text": "Avisos",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_TAB_MONEY": {
      "text": "Mi plata",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_RETRY": {
      "text": "Reintentar",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_BACK": {
      "text": "Volver",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_CONTINUE": {
      "text": "Continuar",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_FINISH": {
      "text": "Terminar",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_GO_HOME": {
      "text": "Ir a Inicio",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_CHANGE": {
      "text": "Cambiar",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_LOADING": {
      "text": "Cargando",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_AMOUNT": {
      "text": "{amount}",
      "fields": {
        "amount": "money"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_DATE": {
      "text": "{date}",
      "fields": {
        "date": "date"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_DATETIME": {
      "text": "{when}",
      "fields": {
        "when": "datetime"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_GREETING": {
      "text": "Hola, {name}",
      "fields": {
        "name": "person_name"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_SIGNIN_TITLE": {
      "text": "Tu plata, clara.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_SIGNIN_BODY": {
      "text": "Entra con tu usuaria de prueba.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_SIGNIN_EMAIL": {
      "text": "Correo",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_SIGNIN_PASSWORD": {
      "text": "Clave",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_SIGNIN_SUBMIT": {
      "text": "Entrar",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_SIGNIN_FAILED": {
      "text": "No pudimos entrar. Revisa tu correo y tu clave.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_SIGN_OUT": {
      "text": "Cerrar sesión",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_BALANCE_AVAILABLE": {
      "text": "Disponible",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_BALANCE_HELD": {
      "text": "En verificación: {amount}",
      "fields": {
        "amount": "money"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_MOVEMENTS_TITLE": {
      "text": "Últimos movimientos",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_MOVEMENTS_EMPTY": {
      "text": "Cuando te llegue plata, la verás aquí.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_MOVEMENT_AVAILABLE": {
      "text": "Disponible",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_MOVEMENT_HELD": {
      "text": "En verificación",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_MOVEMENT_COMPLETED": {
      "text": "Completado",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_MOVEMENT_IN": {
      "text": "Recibiste",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_MOVEMENT_OUT": {
      "text": "Enviaste",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_FILE_TITLE": {
      "text": "Tu expediente",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_FILE_ADD": {
      "text": "Agregar fuente",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_FILE_SOURCES": {
      "text": "De dónde viene tu plata",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_FILE_CONTACTS": {
      "text": "Contactos de confianza",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_SOURCE_ACCEPTED": {
      "text": "Aceptado",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_SOURCE_NEEDS_INFO": {
      "text": "Falta un dato",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_SOURCE_FIX": {
      "text": "Corregir",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_CONTACT_ACTIVE": {
      "text": "Activo",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_TYPE_CLIENT": {
      "text": "Cliente o freelance",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_TYPE_FAMILY": {
      "text": "Familiar",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_TYPE_SALE": {
      "text": "Venta",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_TYPE_SALARY": {
      "text": "Salario",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_TYPE_CLIENT_HINT": {
      "text": "Con tu contrato o factura",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_TYPE_FAMILY_HINT": {
      "text": "Lo cuentas con tus palabras",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_TYPE_SALE_HINT": {
      "text": "Con el chat, la publicación o el recibo",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_TYPE_SALARY_HINT": {
      "text": "Con tu contrato o desprendible",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_DOC_TITLE": {
      "text": "Sube tu documento",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_DOC_CAMERA": {
      "text": "Tomar foto",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_DOC_GALLERY": {
      "text": "Elegir de mis fotos",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_DOC_FILE": {
      "text": "Elegir un archivo",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_DOC_WRITE": {
      "text": "Escribir los datos",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_DOC_UPLOADING": {
      "text": "Subiendo tu documento…",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_DOC_FORMAT": {
      "text": "Usa una foto JPG o PNG, o un PDF.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_DOC_TOO_BIG": {
      "text": "Este archivo es muy grande. Prueba con otro.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_DOC_PERMISSION": {
      "text": "No tenemos permiso para abrirlo. Puedes elegir un archivo.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_DOC_FALLBACK": {
      "text": "El documento solicitado",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_VOICE_TITLE": {
      "text": "Cuéntanos",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_VOICE_START": {
      "text": "Tocar para hablar",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_VOICE_STOP": {
      "text": "Terminar de hablar",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_VOICE_LISTENING": {
      "text": "Te escuchamos…",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_VOICE_FIELD": {
      "text": "Lo que nos cuentas",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_VOICE_PROCESSING": {
      "text": "Ordenando lo que nos contaste…",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_REVIEW_TITLE": {
      "text": "Revisa tus datos",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_REVIEW_SAVE": {
      "text": "Confirmar y guardar",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_FIELD_PAYER": {
      "text": "Quién te paga",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_FIELD_SENDER": {
      "text": "Quién te envía la plata",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_FIELD_BUYER": {
      "text": "Quién te compró",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_FIELD_COUNTRY": {
      "text": "País desde donde llega",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_FIELD_RELATIONSHIP": {
      "text": "Parentesco",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_FIELD_PURPOSE": {
      "text": "Para qué es",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_FIELD_AMOUNT": {
      "text": "Monto",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_FIELD_CURRENCY": {
      "text": "Moneda",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_FIELD_PERIODICITY": {
      "text": "Cada cuánto",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_FIELD_VALID_FROM": {
      "text": "Desde",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_FIELD_VALID_TO": {
      "text": "Hasta",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_FIELD_DATE": {
      "text": "Fecha",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_FIELD_DATE_HINT": {
      "text": "Año-mes-día",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_FIELD_CHECK": {
      "text": "Revisa este dato",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_CURRENCY_USD": {
      "text": "Dólares",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_CURRENCY_COP": {
      "text": "Pesos",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_RELATIONSHIP": {
      "text": "{relationship}",
      "fields": {
        "relationship": "relationship_label"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_PURPOSE_RENT": {
      "text": "Arriendo",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_PURPOSE_FOOD": {
      "text": "Comida",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_PURPOSE_EDUCATION": {
      "text": "Educación",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_PURPOSE_HEALTH": {
      "text": "Salud",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_PURPOSE_GENERAL_SUPPORT": {
      "text": "Gastos del mes",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_PURPOSE_OTHER": {
      "text": "Otro",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_PERIODICITY_ONE_OFF": {
      "text": "Una sola vez",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_PERIODICITY_WEEKLY": {
      "text": "Cada semana",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_PERIODICITY_BIWEEKLY": {
      "text": "Cada quincena",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_PERIODICITY_MONTHLY": {
      "text": "Cada mes",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_PERIODICITY_IRREGULAR": {
      "text": "Sin fecha fija",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_COUNTRY_US": {
      "text": "Estados Unidos",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_COUNTRY_CL": {
      "text": "Chile",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_COUNTRY_CO": {
      "text": "Colombia",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_COUNTRY_VE": {
      "text": "Venezuela",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_COUNTRY_ES": {
      "text": "España",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_COUNTRY_MX": {
      "text": "México",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_COUNTRY_AR": {
      "text": "Argentina",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_COUNTRY_PE": {
      "text": "Perú",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_COUNTRY_EC": {
      "text": "Ecuador",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_COUNTRY_PA": {
      "text": "Panamá",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_COUNTRY_BR": {
      "text": "Brasil",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_COUNTRY_CA": {
      "text": "Canadá",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_PAYER_TITLE": {
      "text": "Pago nuevo",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_PAYER_UNEXPECTED": {
      "text": "Te llegó un pago de alguien que no está en tu expediente. ¿Lo conoces?",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_PAYER_ADD": {
      "text": "Agregar como contacto de confianza",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_PAYER_NOT_KNOWN": {
      "text": "No lo conozco",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_PAYER_PICK": {
      "text": "¿A qué fuente pertenece?",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_PAYER_NO_SOURCE": {
      "text": "Es una fuente nueva",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_PAYER_RESOLVED": {
      "text": "Este pago ya está en tus contactos de confianza.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_PAYER_REVIEW": {
      "text": "Revisar este pago",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F1"
    },
    "UI_HOLD_TITLE": {
      "text": "Tu pago",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "UI_HOLD_SEE_MISSING": {
      "text": "Ver qué falta",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "UI_HOLD_SEE_CASE": {
      "text": "Ver cómo va",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "UI_HOLD_UPLOAD": {
      "text": "Subir documento",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "UI_HOLD_UPLOAD_OTHER": {
      "text": "Subir otro",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "UI_HOLD_SEND": {
      "text": "Enviar a Belo",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "UI_HOLD_SEND_ANYWAY": {
      "text": "Enviar igual",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "UI_HOLD_NOTE": {
      "text": "Nota para Belo (opcional)",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "UI_HOLD_CHECK_TITLE": {
      "text": "Tu documento",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "UI_HOLD_DECLARATION_TITLE": {
      "text": "Tu declaración registrada",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "UI_HOLD_DECLARATION_USE": {
      "text": "Usar mi declaración y enviar",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "UI_HOLD_DECLARATION_PICK": {
      "text": "¿Cuál declaración usas?",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "UI_HOLD_DECLARATION_NEW": {
      "text": "Contarlo con mis palabras",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "UI_HOLD_BACK": {
      "text": "Volver a tu pago",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "UI_CLOCK_TITLE": {
      "text": "Reloj del caso",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "UI_CLOCK_STEP_DONE": {
      "text": "Hecho",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "UI_CLOCK_STEP_NOW": {
      "text": "Vamos aquí",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "UI_CLOCK_STEP_NEXT": {
      "text": "Sigue",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "UI_CLOCK_MORE_INFO": {
      "text": "Faltó un documento",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F2"
    },
    "UI_NOTICE_TITLE": {
      "text": "Aviso de Belo",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "UI_NOTICE_NEW": {
      "text": "Nuevo",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "UI_NOTICE_OPEN": {
      "text": "Abrir",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "UI_VERIFY_TITLE": {
      "text": "¿Esto es de Belo?",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "UI_VERIFY_FIELD": {
      "text": "Mensaje que recibiste",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "UI_VERIFY_PASTE": {
      "text": "Pegar",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "UI_VERIFY_DICTATE": {
      "text": "Dictar",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "UI_VERIFY_SUBMIT": {
      "text": "Verificar",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "UI_VERIFY_AGAIN": {
      "text": "Verificar otro mensaje",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "UI_VERIFY_SEE_NOTICE": {
      "text": "Ver el aviso",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "UI_VERIFY_SOURCE": {
      "text": "Según el registro de avisos de Belo",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "UI_VERIFY_READING": {
      "text": "Leyendo el mensaje…",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "UI_VERIFY_TIPS": {
      "text": "Para cuidarte:",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F4"
    },
    "UI_SAVINGS": {
      "text": "Alcancía",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "UI_SAVE_YES": {
      "text": "Sí, apartar",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "UI_SAVE_NO": {
      "text": "Ahora no",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "UI_SEND_MOM": {
      "text": "Enviar a mi mamá",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "UI_SEND_MOM_HINT": {
      "text": "Recibe en bolívares",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "UI_SEND_AMOUNT": {
      "text": "¿Cuánto envías en dólares?",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "UI_SEND_INVALID": {
      "text": "Revisa el monto.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "UI_SEND_QUOTE": {
      "text": "Ver cotización",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "UI_QUOTE_TITLE": {
      "text": "Cotización",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "UI_QUOTE_RECEIVES": {
      "text": "Recibe aprox.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "UI_QUOTE_VALID": {
      "text": "Vale por {seconds} s",
      "fields": {
        "seconds": "int"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "UI_SEND_FIRST_TAP": {
      "text": "Confirmar envío",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "UI_SEND_SECOND_TAP": {
      "text": "Toca otra vez para enviar",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "UI_SEND_DONE_TITLE": {
      "text": "Listo",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "UI_CARD_TITLE": {
      "text": "Tarjeta familiar",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "UI_CARD_SHARE_FAMILY": {
      "text": "Compartir con mi familia",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "UI_CARD_SHARE": {
      "text": "Compartir",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "UI_CARD_UNAVAILABLE": {
      "text": "En este dispositivo no se puede compartir la tarjeta.",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F5"
    },
    "UI_DEMO_TITLE": {
      "text": "Panel de demo",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_DEMO_PAYER": {
      "text": "Pago de pagador inesperado",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_DEMO_HOLD": {
      "text": "Pago en verificación",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_DEMO_SMS": {
      "text": "SMS falso",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_DEMO_CONTRACT": {
      "text": "Usar contrato demo",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_DEMO_DICTATION": {
      "text": "Dictado demo",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_DEMO_DICTATION_TEXT": {
      "text": "mi hermano Luis me manda cien dólares cada mes desde Chile para el arriendo",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_DEMO_RESET": {
      "text": "Reiniciar demo",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_DEMO_DONE": {
      "text": "Hecho",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_DEMO_STATUS": {
      "text": "Estado de la demo",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_DEMO_CACHE_HITS": {
      "text": "Aciertos de la caché de IA: {count}",
      "fields": {
        "count": "int"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_DEMO_CACHE_MISSES": {
      "text": "Fallos de la caché de IA: {count}",
      "fields": {
        "count": "int"
      },
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    },
    "UI_DEMO_ADAPTER_MOCK": {
      "text": "Adaptador de Belo: simulado (mock)",
      "fields": {},
      "channels": [
        "in_app"
      ],
      "audience": "user",
      "owner_feature": "F6"
    }
  }
} as const;
