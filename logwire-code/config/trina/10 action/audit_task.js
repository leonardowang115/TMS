var OffsetDateTime = Java.type("java.time.OffsetDateTime");
var HSSFSheet = Java.type("org.apache.poi.hssf.usermodel.HSSFSheet");
var HSSFRow =Java.type("org.apache.poi.hssf.usermodel.HSSFRow");
var HSSFRichTextString =Java.type("org.apache.poi.hssf.usermodel.HSSFRichTextString");
var HSSFFont =Java.type("org.apache.poi.hssf.usermodel.HSSFFont");
var HSSFDataFormat =Java.type("org.apache.poi.hssf.usermodel.HSSFDataFormat");
var HSSFCellStyle =Java.type("org.apache.poi.hssf.usermodel.HSSFCellStyle");
var HSSFCell =Java.type("org.apache.poi.hssf.usermodel.HSSFCell");
var HSSFWorkbook =Java.type("org.apache.poi.hssf.usermodel.HSSFWorkbook");
var CellRangeAddress =Java.type("org.apache.poi.ss.util.CellRangeAddress");
var RegionUtil = Java.type("org.apache.poi.ss.util.RegionUtil");
var BorderStyle = Java.type("org.apache.poi.ss.usermodel.BorderStyle");
var HorizontalAlignment=Java.type("org.apache.poi.ss.usermodel.HorizontalAlignment");
var VerticalAlignment= Java.type("org.apache.poi.ss.usermodel.VerticalAlignment");
var FillPatternType=Java.type("org.apache.poi.ss.usermodel.FillPatternType")
var Font=Java.type("org.apache.poi.ss.usermodel.Font")
var IndexedColors=Java.type("org.apache.poi.ss.usermodel.IndexedColors")
var File = Java.type("java.io.File");
var FileInputStream = Java.type("java.io.FileInputStream");
var InputStream = Java.type("java.io.InputStream");
var FileOutputStream = Java.type("java.io.FileOutputStream");
var OutputStream = Java.type("java.io.OutputStream");
var Color = Java.type("java.awt.Color");
var XSSFWorkbook = Java.type("org.apache.poi.xssf.usermodel.XSSFWorkbook");
var XSSFSheet = Java.type("org.apache.poi.xssf.usermodel.XSSFSheet");
var Workbook = Java.type("org.apache.poi.ss.usermodel.Workbook");
var HSSFClientAnchor = Java.type("org.apache.poi.hssf.usermodel.HSSFClientAnchor");
var XSSFClientAnchor = Java.type("org.apache.poi.xssf.usermodel.XSSFClientAnchor");
var HSSFPatriarch = Java.type("org.apache.poi.hssf.usermodel.HSSFPatriarch");
var HSSFShapeGroup = Java.type("org.apache.poi.hssf.usermodel.HSSFShapeGroup");
var EscherGraphics = Java.type("org.apache.poi.hssf.usermodel.EscherGraphics");
var EscherGraphics2d = Java.type("org.apache.poi.hssf.usermodel.EscherGraphics2d");
var HSSFColor = Java.type("org.apache.poi.hssf.util.HSSFColor");
var CellStyle = Java.type("org.apache.poi.ss.usermodel.CellStyle");
var HSSFSimpleShape = Java.type("org.apache.poi.hssf.usermodel.HSSFSimpleShape");
var HSSFShape = Java.type("org.apache.poi.hssf.usermodel.HSSFShape");
var CellReference = Java.type("org.apache.poi.ss.util.CellReference");
var JRMapArrayDataSource = Java.type("net.sf.jasperreports.engine.data.JRMapArrayDataSource")
var JRXmlLoader = Java.type("net.sf.jasperreports.engine.xml.JRXmlLoader")
var JasperCompileManager = Java.type("net.sf.jasperreports.engine.JasperCompileManager")
var JasperFillManager = Java.type("net.sf.jasperreports.engine.JasperFillManager")
var JRExporterParameter = Java.type("net.sf.jasperreports.engine.JRExporterParameter")
var JRPdfExporter = Java.type("net.sf.jasperreports.engine.export.JRPdfExporter")
var ByteArrayInputStream =Java.type("java.io.ByteArrayInputStream")
var ByteArrayOutputStream=Java.type("java.io.ByteArrayOutputStream")
var Document = Java.type("logwire.web.service.document.Document")

function logmsg(msg) {
  common.getLogger("*********audit_task*********").info(msg);
}

tasks.costCnApprovedSendMail = function ($, taskContext, args) {
  logmsg("==================costCnApprovedSendMail开始================")
  var cn_ser = $.queryService.select("shipment_with_costCnQuery").eq("user_defined6_icon_gid","TRINA.LOG_AUDIT").orderBy("attribute1", true).findAll();
  logmsg("========cn_ser=======" + cn_ser)
  costSendLogMail($,cn_ser);
  // var cn_ser1 = $.queryService.select("shipment_with_costCn_hwQuery").eq("user_defined6_icon_gid","TRINA.LOG_AUDIT").orderBy("attribute1", true).findAll();
  // logmsg("========cn_ser1=======" + cn_ser1)
  // costSendLogMail($,cn_ser1);
  logmsg("==================costCnApprovedSendMail结束================")
}

tasks.costHwApprovedSendMail = function ($, taskContext, args) {
  logmsg("==================costHwApprovedSendMail开始================")
  // var cn_ser = $.queryService.select("shipment_with_costCnQuery").eq("user_defined6_icon_gid","TRINA.LOG_AUDIT").orderBy("attribute1", true).findAll();
  // logmsg("========cn_ser=======" + cn_ser)
  // costSendLogMail($,cn_ser);
  var cn_ser1 = $.queryService.select("shipment_with_costCn_hwQuery").eq("user_defined6_icon_gid","TRINA.LOG_AUDIT").orderBy("attribute1", true).findAll();
  logmsg("========cn_ser1=======" + cn_ser1)
  costSendLogMail($,cn_ser1);
  logmsg("==================costHwApprovedSendMail结束================")
}

function costSendLogMail($,rows) {//结算单发送邮件定时任务function
  logmsg("==================costSendLogMail开始================")
  //1、按处理人分组--创建人
  // logmsg("========rows=======" + rows)
  var group_by_insert_user = common.hashMap();
  for (var j = 0; j < rows.length; j++) {
    // logmsg("========rows[j]=======" + rows[j])
    if (!group_by_insert_user[rows[j].get("insert_user")]) {
      var list = common.arrayList();
      list.add(rows[j]);
      group_by_insert_user[rows[j].get("insert_user")] = list;
    }else {
      group_by_insert_user[rows[j].get("insert_user")].add(rows[j])
    }
  }
  // logmsg("=========group_by_insert_user=========" + group_by_insert_user);
  //2、遍历group_by_insert_user分别给审核人发送邮件;
  for (var key in group_by_insert_user) {
    //2.1遍历，获取运单号
    // logmsg("=========key=========" + key);
    var list1 = group_by_insert_user.get(key)
    var group_by_attribute1 = common.hashMap();
    var title="结算单审核提醒";

    // var content = "您好！\n\t        附件为需要您审核的结算单列表。请及时处理：\n\t http://otm.trinasolar.com/ \n\t"
    // content = content + "谢谢！"

    var content = "您好！您有以下结算单已通过承运商审核，请及时处理(处理地址:http://otm.trinasolar.com/)：\n\t"
    content = content + "<table cellspacing='0' cellpadding='0' border='1px'><tr><th>提单号</th><th>订舱/托书号</th><th>运单号</th><th>PI号</th><th>承运商简称</th><th>目的地</th></tr>"
    for (var k = 0; k < list1.length; k++) {
      content = content + "<tr><td>"+ list1[k].attribute1 +"</td><td>"+ list1[k].attribute12 +"</td><td>"+ list1[k].shipment_xid +"</td><td>"+ list1[k].attribute2 +"</td><td>"+ list1[k].servprov_gid__location_xid +"</td><td>"+ list1[k].dest_location_gid__location_name +"</td></tr>"
    }
    content = content + "</table>"
    content = content + "谢谢！"
    //2.2获取承运商邮箱列表
    var emailList = common.arrayList();//接收邮箱列表
    var emailListSql = "select * from CONTACT where gl_user_gid = '"+ key +"' and email_address is not null";
    logmsg("=========emailListSql=========" + emailListSql);
    var emailListSqlList = $.queryService.jdbcTemplate.queryForList(emailListSql);
    logmsg("=========emailListSqlList=========" + emailListSqlList);
    for (var l = 0; l < emailListSqlList.length; l++) {
      emailList.add(emailListSqlList[l].email_address);
    }
    // emailList.add("ian.gao@greaconsulting.com");//gaoyang测试账号
    logmsg("=========emailList=========" + emailList);
    //2.3其他-抄送列表、附件列表
    var emailCopyList = common.arrayList();//抄送邮箱列表

    // var filesList = common.arrayList();//附件列表
    // var file_return = common.ducExcelReturnCode($,list1);//生成excel文件
    // var document = new Document(file_return.filename,file_return.outstream.toByteArray(), "application/vnd.ms-excel");
    // var code1 = $.documentService.save(document)
    // filesList.add(code1);
    // var code = "examineEmailMassage";//邮件配置code
    // common.sendRejectShipmentMail(title, content, emailList, emailCopyList, filesList, code);

    var fileName = "物流待审核结算单.xls"
    common.sendEmail($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, "", title, content, list1, fileName);
  }
  logmsg("==================costSendLogMail结束================")
}

//生成报表
common.ducExcelReturnCode = function($, rows) {
  // logmsg("===========rows==========="+rows)
  var tittles = [["提单号","attribute1"],
                 ["订舱/托书号","attribute12"],
                 ["运单号","shipment_xid"],
                 ["PI号","attribute2"],
                 ["承运商简称","servprov_gid__location_xid"],
                 ["目的地","dest_location_gid__location_name"]]//tittle是一个list
  var workbook = new HSSFWorkbook();
  var sheet = workbook.createSheet("Sheet1");
  // 设置列宽
  sheet.setColumnWidth(0, 8000);
  sheet.setColumnWidth(1, 8000);
  sheet.setColumnWidth(2, 8000);
  sheet.setColumnWidth(3, 8000);
  sheet.setColumnWidth(4, 8000);
  sheet.setColumnWidth(5, 8000);
  //设置导出的表的名字
  var  fileName = "待审核结算单列表.xls";
  //设置头
  var rowNum =1;
  var headers = common.arrayList();
  tittles.forEach(function(tittle){
    headers.add(tittle[0])
  })
  var tlength = tittles.length  //标题的长度
  var row = sheet.createRow(0);
  var style = workbook.createCellStyle();
  var font = workbook.createFont();
  font.setBold(true);
  style.setAlignment(HorizontalAlignment.CENTER);//单元格居中
  style.setFont(font);
  for(var i=0;i<headers.length;i++) {
    var cell = row.createCell(i);
    var text = new HSSFRichTextString(headers[i]);
    cell.setCellValue(text);
    cell.setCellStyle(style);
  }
  rows.forEach(function(data){
    var rown = sheet.createRow(rowNum);
    for(var j = 0;j<tlength;j++){
      if(data.get(tittles[j][1])==null){
        rown.createCell(j).setCellValue("");
      }else{
        rown.createCell(j).setCellValue(data.get(tittles[j][1]).toString());
      }
    }
    rowNum++;
  })
  var outstream = new ByteArrayOutputStream();
  workbook.write(outstream);
  workbook.close();
  var file_return = common.hashMap();
  file_return.put("filename",fileName);
  file_return.put("outstream",outstream);
  return file_return;
}
