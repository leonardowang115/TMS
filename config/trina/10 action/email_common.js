var System = Java.type("java.lang.System");

function logmsg(msg) {
  common.getLogger("email_common.js").info(msg);
}

common.emailMessage = Java.type("jodd.mail.EmailMessage")
//common.MIMETYPES = Java.type("jodd.util.MimeTypes")
common.email = Java.type("jodd.mail.Email")

common.sendEmail = function ($, mailHost, authUsername, password, mailFrom, mailTo, mailCc, title, htmlContent, rows, fileName) {
  System.setProperty("mail.mime.splitlongparameters", "false");
  if (common.isNullOrEmpty(mailHost) || common.isNullOrEmpty(authUsername)
  || common.isNullOrEmpty(password) || common.isNullOrEmpty(mailFrom) || common.isNullOrEmpty(mailTo)) {
    logmsg("===========邮件无数据=========")
  }
  var send_flag = true;
  if (mailTo.length > 0) {
    for (var i = 0; i < mailTo.length; i++) {
      if (mailTo[i] == null || mailTo[i] == undefined || mailTo[i] == "" ) {
        send_flag = false;
      }
    }
  }else if (mailTo.length <= 0) {
    send_flag = false;
  }
  if (send_flag) {
    //Create an Email
    var email = common.email.create()
    //Create and EmailMessage
    var htmlMessage = new common.emailMessage(htmlContent, common.MIMETYPES.MIME_TEXT_HTML)
    //Setup properties for Email
    email.from(mailFrom)
    for (var i = 0; i < mailTo.length; i++) {
      email.to(mailTo[i])
    }
    // email.to("ian.gao@greaconsulting.com")
    email.cc(mailCc)
    email.subject(title)
    email.addMessage(htmlMessage)

    var EmailAttachment = Java.type("jodd.mail.EmailAttachment")
    // var FileAttachment = Java.type("jodd.mail.att.FileAttachment")
    var file_return = common.ducExcelReturnCode($,rows);//生成excel文件
    var ByteArrayAttachment = Java.type("jodd.mail.att.ByteArrayAttachment")
    EmailAttachment = new ByteArrayAttachment(file_return.outstream.toByteArray(), "application/vnd.ms-excel", fileName,fileName);
    email.attach(EmailAttachment);

    //Sending email
    var smtpServer = Java.type("jodd.mail.SmtpServer").create(mailHost, 25).authenticateWith(authUsername, password)
    var session = Java.type("jodd.mail.SendMailSession")
    session = smtpServer.createSession()
    session.open()
    session.sendMail(email)
    session.close()
  }
}

common.sendMeandateEmail = function ($, mailHost, authUsername, password, mailFrom, mailTo, mailCc, title, htmlContent, rows, excelFileName, pdfFileName, excelOutstream, pdfOutstream) {
  System.setProperty("mail.mime.splitlongparameters", "false");
  if (common.isNullOrEmpty(mailHost) || common.isNullOrEmpty(authUsername)
  || common.isNullOrEmpty(password) || common.isNullOrEmpty(mailFrom) || common.isNullOrEmpty(mailTo)) {
    logmsg("===========邮件无数据=========")
  }
  logmsg("===========mailTo=========" + mailTo)
  logmsg("===========mailTo.length=========" + mailTo.length)
  var send_flag = true;
  if (mailTo.length > 0) {
    for (var i = 0; i < mailTo.length; i++) {
      if (mailTo[i] == null || mailTo[i] == undefined || mailTo[i] == "" ) {
        send_flag = false;
      }
    }
  }else if (mailTo.length <= 0) {
    send_flag = false;
  }
  if (send_flag) {
    //Create an Email
    var email = common.email.create()
    //Create and EmailMessage
    var htmlMessage = new common.emailMessage(htmlContent, common.MIMETYPES.MIME_TEXT_HTML)
    //Setup properties for Email
    email.from(mailFrom)
    for (var i = 0; i < mailTo.length; i++) {
      logmsg("===========mailTo[i]====1=====" + mailTo[i])
      email.to(mailTo[i])
    }
    // email.to("ian.gao@greaconsulting.com")
    email.cc(mailCc)
    email.subject(title)
    email.addMessage(htmlMessage)

    var EmailAttachment1 = Java.type("jodd.mail.EmailAttachment")
    var ByteArrayAttachment1 = Java.type("jodd.mail.att.ByteArrayAttachment")
    var EmailAttachment2 = Java.type("jodd.mail.EmailAttachment")
    var ByteArrayAttachment2 = Java.type("jodd.mail.att.ByteArrayAttachment")

    EmailAttachment1 = new ByteArrayAttachment1(excelOutstream.toByteArray(), "application/vnd.ms-excel", excelFileName,excelFileName);
    EmailAttachment2 = new ByteArrayAttachment1(pdfOutstream.toByteArray(), "application/pdf", pdfFileName,pdfFileName);

    email.attach(EmailAttachment1);
    email.attach(EmailAttachment2);

    //Sending email
    var smtpServer = Java.type("jodd.mail.SmtpServer").create(mailHost, 25).authenticateWith(authUsername, password)
    var session = Java.type("jodd.mail.SendMailSession")
    session = smtpServer.createSession()
    session.open()
    session.sendMail(email)
    session.close()
  }
}

// 发送邮件-提前提供附件
common.sendEmailWithFile = function ($, mailHost, authUsername, password, mailFrom, mailTo, mailCc, title, htmlContent, file_return, fileName) {
  System.setProperty("mail.mime.splitlongparameters", "false");
  if (common.isNullOrEmpty(mailHost) || common.isNullOrEmpty(authUsername)
  || common.isNullOrEmpty(password) || common.isNullOrEmpty(mailFrom) || common.isNullOrEmpty(mailTo)) {
    logmsg("===========邮件无数据=========")
  }
  var send_flag = true;
  if (mailTo.length > 0) {
    for (var i = 0; i < mailTo.length; i++) {
      if (mailTo[i] == null || mailTo[i] == undefined || mailTo[i] == "" ) {
        send_flag = false;
      }
    }
  }else if (mailTo.length <= 0) {
    send_flag = false;
  }
  if (send_flag) {
    //Create an Email
    var email = common.email.create()
    //Create and EmailMessage
    var htmlMessage = new common.emailMessage(htmlContent, common.MIMETYPES.MIME_TEXT_HTML)
    //Setup properties for Email
    email.from(mailFrom)
    for (var i = 0; i < mailTo.length; i++) {
      email.to(mailTo[i])
    }
    // email.to("ian.gao@greaconsulting.com")
    email.cc(mailCc)
    email.subject(title)
    email.addMessage(htmlMessage)
    // email.addHtml(htmlMessage)

    var EmailAttachment = Java.type("jodd.mail.EmailAttachment")
    var ByteArrayAttachment = Java.type("jodd.mail.att.ByteArrayAttachment")
    EmailAttachment = new ByteArrayAttachment(file_return.outstream.toByteArray(), "application/vnd.ms-excel", fileName,fileName);
    email.attach(EmailAttachment);

    //Sending email
    var smtpServer = Java.type("jodd.mail.SmtpServer").create(mailHost, 25).authenticateWith(authUsername, password)
    var session = Java.type("jodd.mail.SendMailSession")
    session = smtpServer.createSession()
    session.open()
    session.sendMail(email)
    session.close()
  }
}


common.sendEmailWithOutFile = function ($, mailHost, authUsername, password, mailFrom, mailTo, mailCc, title, htmlContent) {
  System.setProperty("mail.mime.splitlongparameters", "false");
  if (common.isNullOrEmpty(mailHost) || common.isNullOrEmpty(authUsername)
  || common.isNullOrEmpty(password) || common.isNullOrEmpty(mailFrom) || common.isNullOrEmpty(mailTo)) {
    logmsg("===========邮件无数据=========")
  }
  var send_flag = true;
  if (mailTo.length > 0) {
    for (var i = 0; i < mailTo.length; i++) {
      if (mailTo[i] == null || mailTo[i] == undefined || mailTo[i] == "" ) {
        send_flag = false;
      }
    }
  }else if (mailTo.length <= 0) {
    send_flag = false;
  }
  if (send_flag) {
    //Create an Email
    var email = common.email.create()
    //Create and EmailMessage
    var htmlMessage = new common.emailMessage(htmlContent, common.MIMETYPES.MIME_TEXT_HTML)
    //Setup properties for Email
    email.from(mailFrom)
    for (var i = 0; i < mailTo.length; i++) {
      email.to(mailTo[i])
    }
    // email.to("ian.gao@greaconsulting.com")
    if (!_isNullOrEmpty(mailCc) && mailCc != '') {
      for (var i = 0; i < mailCc.length; i++) {
        email.cc(mailCc[i])
      }
    }
    // email.cc(mailCc)
    email.subject(title)
    email.addMessage(htmlMessage)

    //Sending email
    var smtpServer = Java.type("jodd.mail.SmtpServer").create(mailHost, 25).authenticateWith(authUsername, password)
    var session = Java.type("jodd.mail.SendMailSession")
    session = smtpServer.createSession()
    session.open()
    session.sendMail(email)
    session.close()
  }
}

common.sendMeandateEmailWithExcel = function ($, mailHost, authUsername, password, mailFrom, mailTo, mailCc, title, htmlContent, rows, excelFileName, excelOutstream) {
  System.setProperty("mail.mime.splitlongparameters", "false");
  System.setProperty("mail.smtp.auth", "true");
  System.setProperty("mail.smtp.auth.mechanisms", "NTLM");
  if (common.isNullOrEmpty(mailHost) || common.isNullOrEmpty(authUsername)
  || common.isNullOrEmpty(password) || common.isNullOrEmpty(mailFrom) || common.isNullOrEmpty(mailTo)) {
    logmsg("===========邮件无数据=========")
  }
  logmsg("===========mailTo=========" + mailTo)
  logmsg("===========mailTo.length=========" + mailTo.length)
  var send_flag = true;
  if (mailTo.length > 0) {
    for (var i = 0; i < mailTo.length; i++) {
      if (mailTo[i] == null || mailTo[i] == undefined || mailTo[i] == "" ) {
        send_flag = false;
      }
    }
  }else if (mailTo.length <= 0) {
    send_flag = false;
  }
  if (send_flag) {
    //Create an Email
    var email = common.email.create()
    //Create and EmailMessage
    var htmlMessage = new common.emailMessage(htmlContent, common.MIMETYPES.MIME_TEXT_HTML)
    //Setup properties for Email
    email.from(mailFrom)
    for (var i = 0; i < mailTo.length; i++) {
      logmsg("===========mailTo[i]====1=====" + mailTo[i])
      email.to(mailTo[i])
    }
    // email.to("ian.gao@greaconsulting.com")
    if (!_isNullOrEmpty(mailCc) && mailCc != '') {
      for (var i = 0; i < mailCc.length; i++) {
        email.cc(mailCc[i])
      }
    }
    // email.cc(mailCc)
    email.subject(title)
    email.addMessage(htmlMessage)

    var EmailAttachment1 = Java.type("jodd.mail.EmailAttachment")
    var ByteArrayAttachment1 = Java.type("jodd.mail.att.ByteArrayAttachment")

    EmailAttachment1 = new ByteArrayAttachment1(excelOutstream.toByteArray(), "application/vnd.ms-excel", excelFileName,excelFileName);
    // EmailAttachment1 = new ByteArrayAttachment1(excelOutstream.toByteArray(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", excelFileName,excelFileName);
    logmsg("===========excelFileName===========" + excelFileName);

    email.attach(EmailAttachment1);

    //Sending email
    logmsg("===========mailHost=========" + mailHost)
    var smtpServer = Java.type("jodd.mail.SmtpServer").create(mailHost, 25).authenticateWith(authUsername, password)
    var session = Java.type("jodd.mail.SendMailSession")
    session = smtpServer.createSession()
    session.open()
    session.sendMail(email)
    session.close()
  }
}
// 发送邮件-附件流附件
common.sendEmailWithoutFile2 = function ($, mailHost, authUsername, password, mailFrom, mailTo, mailCc, title, htmlContent, file_return, fileName,file_return2,fileName2) {
  System.setProperty("mail.mime.splitlongparameters", "false");
  if (common.isNullOrEmpty(mailHost) || common.isNullOrEmpty(authUsername)
      || common.isNullOrEmpty(password) || common.isNullOrEmpty(mailFrom) || common.isNullOrEmpty(mailTo)) {
    logmsg("===========邮件无数据=========")
  }
  var send_flag = true;
  if (mailTo.length > 0) {
    for (var i = 0; i < mailTo.length; i++) {
      if (mailTo[i] == null || mailTo[i] == undefined || mailTo[i] == "" ) {
        send_flag = false;
      }
    }
  }else if (mailTo.length <= 0) {
    send_flag = false;
  }
  if (send_flag) {
    //Create an Email
    var email = common.email.create()
    //Create and EmailMessage
    var htmlMessage = new common.emailMessage(htmlContent, common.MIMETYPES.MIME_TEXT_HTML)
    //Setup properties for Email
    email.from(mailFrom)
    for (var i = 0; i < mailTo.length; i++) {
      email.to(mailTo[i])
    }
    // email.to("ian.gao@greaconsulting.com")
    email.cc(mailCc)
    email.subject(title)
    email.addMessage(htmlMessage)
    // email.addHtml(htmlMessage)

    var EmailAttachment = Java.type("jodd.mail.EmailAttachment")
    var EmailAttachment2 = Java.type("jodd.mail.EmailAttachment")
    var ByteArrayAttachment = Java.type("jodd.mail.att.ByteArrayAttachment")
    if (!common.isNullOrEmpty(file_return)){
      EmailAttachment = new ByteArrayAttachment(file_return, "application/vnd.ms-excel", fileName,fileName);
      email.attach(EmailAttachment);
    }
    if (!common.isNullOrEmpty(file_return2)){
      EmailAttachment2 = new ByteArrayAttachment(file_return2.outstream.toByteArray(), "application/vnd.ms-excel", fileName2,fileName2);
      email.attach(EmailAttachment2);
    }


    //Sending email
    var smtpServer = Java.type("jodd.mail.SmtpServer").create(mailHost, 25).authenticateWith(authUsername, password)
    var session = Java.type("jodd.mail.SendMailSession")
    session = smtpServer.createSession()
    session.open()
    session.sendMail(email)
    session.close()
  }
}
