function logmsg(msg){
    common.getLogger("********inland_rate_email.js********").info(msg)
}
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
tasks.inland_rate_email = function ($, taskContext, args) {
    logmsg("==================inland_rate_email开始================")

    var inland_rate_sql="select rg.rate_geo_xid,rg.rate_geo_desc,xl.source_location_gid,xl.dest_location_gid,rg.expiration_date+1/3 expiration_date from rate_geo rg,x_lane xl where  rg.x_lane_gid = xl.x_lane_gid and attribute20 in('国内询价','国内招标')  and is_active ='Y'  and EXPIRATION_DATE >= SYSDATE+1/3  and  EXPIRATION_DATE < SYSDATE + 10+1/3 "
    var inland_rate_list = $.queryService.jdbcTemplate.queryForList(inland_rate_sql);
    logmsg("========inland_rate_list=======" + inland_rate_list)
    inlandRateEmail($,inland_rate_list);
    logmsg("==================inland_rate_email结束================")
}
function inlandRateEmail($,rows) {//定时发送费率到期提醒function
    logmsg("==================inlandRateEmail开始================")
    if(rows.length>0){
            //2.1遍历，获取运单号
            // logmsg("=========key=========" + key);
            var title="费率到期邮件提醒";
            var content = "您好！以下费率即将到期，请及时更新(处理地址:http://otm.trinasolar.com/)：\n\t"
            // content = content + "<table cellspacing='0' cellpadding='0' border='1px'><tr><th>费率标识</th><th>标号</th><th>有效日期</th><th>失效日期</th><th>费率类型</th></tr>"
            // for (var k = 0; k < rows.length; k++) {
            //     content = content + "<tr><td>"+ rows[k].rate_geo_xid +"</td><td>"+ rows[k].rate_geo_desc +"</td><td>"+ rows[k].effective_date +"</td><td>"+ rows[k].expiration_date +"</td><td>"+ rows[k].attribute20 +"</td></tr>"
            // }
            content = content + "</table>"
            content = content + "谢谢！"
            var fileName = "费率到期提醒.xls"
            var emailList = common.arrayList();
            //emailList.add("zhaoxin.bian@trinasolar.com");//bzx
            emailList.add("TSL_Service_Platform_Logistics_Domestic@trinasolar.com");
            emailList.add("TSL_Logistics_Allocation@trinasolar.com");
            common.sendEmail($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, "", title, content, rows, fileName);
        logmsg("==================inlandRateEmail结束================")


    }
}
//生成报表
common.ducExcelReturnCode = function($, rows) {
    // logmsg("===========rows==========="+rows)
    var tittles = [["运输合同标识","rate_geo_xid"],
        ["标号","rate_geo_desc"],
        ["发货点标识","source_location_gid"],
        ["目的地运输地点标识","dest_location_gid"],
        ["失效日期","expiration_date"]]//tittle是一个list
    var workbook = new HSSFWorkbook();
    var sheet = workbook.createSheet("Sheet1");
    // 设置列宽
    sheet.setColumnWidth(0, 8000);
    sheet.setColumnWidth(1, 8000);
    sheet.setColumnWidth(2, 8000);
    sheet.setColumnWidth(3, 8000);
    sheet.setColumnWidth(4, 8000);
    //设置导出的表的名字
    var  fileName = "费率表.xls";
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