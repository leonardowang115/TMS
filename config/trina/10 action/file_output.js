function logmsg(msg) {
	common.getLogger("**********file_output.js**********").info(msg);
}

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
var FillPatternType=Java.type("org.apache.poi.ss.usermodel.FillPatternType");
var Font=Java.type("org.apache.poi.ss.usermodel.Font");
var IndexedColors=Java.type("org.apache.poi.ss.usermodel.IndexedColors");

//导出委托书excel
servletActions.inlandReportExcelOut = function($, queryName, request, httpResponse){
  logmsg("======inlandReportExcelOut======开始======")
  var rows = request.body.selectedRows;
  logmsg("======rows======" + rows);

  // 一、数据准备
      // 勾选的数据分组，区分组件料件-按提单分组并去重，并根据提单号查询数据
      var attribute1_zujian_map = common.hashMap();
      var attribute1_liaojian_map = common.hashMap();
      for (var i = 0; i < rows.length; i++) {
        if (rows[i].parcel_zone == '国内组件') {
          if (!attribute1_zujian_map[rows[i].attribute1]) {
            var data_map = common.hashMap();
            var data = $.queryService.select("shipment").eq("attribute1",rows[i].attribute1).findAll();
						for (var j = 0; j < data.length; j++) {
							var sql = "select ship.shipment_gid,orr.total_ship_unit_count, from shipment ship left join order_movement om on om.shipment_gid = ship.shipment_gid left join order_release orr on orr.order_release_gid = om.order_release_gid left join order_release_line orl on orl.order_release_gid = orr.order_release_gid left join ship_unit sp on sp.ship_unit_gid = orl.order_release_line_gid where ship.shipment_gid = '"+ data[j].shipment_gid +"'";
						}
            data_map.put("attribute1",rows[i].attribute1);
            data_map.put("data",data);
            attribute1_zujian_map[rows[i].attribute1] = data_map;
          }
        }else {
          if (!attribute1_liaojian_map[rows[i].attribute1]) {
            var data_map = common.hashMap();
            var data = $.queryService.select("shipment").eq("attribute1",rows[i].attribute1).findAll();
            data_map.put("attribute1",rows[i].attribute1);
            data_map.put("data",data);
            attribute1_liaojian_map[rows[i].attribute1] = data_map;
          }

        }
      }

  // 二、创建工作簿
    var fileName_zujian = 'fileName_zujian.xls'; //文件名称
    var fileName_liaojian = 'fileName_liaojian.xls'; //文件名称
    var workbook_zujian = new HSSFWorkbook();  //创建工作簿
    var workbook_liaojian = new HSSFWorkbook();  //创建工作簿
    var sheet_zujian = workbook.createSheet('国内组件'); //创建sheet页
    var sheet_liaojian = workbook.createSheet('国内料件'); //创建sheet页

  // 三、分别调用组件和料件生成excel方法


  // 六、导出

  logmsg("======inlandReportExcelOut======结束======")
}
servletActions.inlandReportExcelOut.action="inlandReportExcelOut"
servletActions.inlandReportExcelOut.transaction = true
servletActions.inlandReportExcelOut.transactionTimeout = 30000

function createZujianExcel(workbook,sheet,map) {
  // 一、创建合并单元格对象
    sheet.setColumnWidth(1, 12*256);  //A列宽
    sheet.setColumnWidth(2, 12*256);  //B列宽
    sheet.setColumnWidth(3, 12*256);  //C列宽
    sheet.setColumnWidth(4, 12*256);  //D列宽-一个字符256列宽-一个汉字占两个字符
    sheet.setColumnWidth(5, 12*256);  //E列宽
    sheet.setColumnWidth(6, 20*256);  //F列宽
    sheet.setColumnWidth(7, 20*256);  //G列宽
    sheet.setColumnWidth(8, 14*256);  //H列宽
    sheet.setColumnWidth(9, 20*256);  //I列宽
    sheet.setColumnWidth(10, 20*256);  //J列宽
    sheet.setColumnWidth(11, 20*256);  //K列宽
    sheet.setColumnWidth(12, 20*256);  //L列宽
    sheet.setColumnWidth(13, 20*256);  //M列宽
    sheet.setColumnWidth(14, 20*256);  //N列宽
    sheet.setColumnWidth(15, 20*256);  //O列宽
    sheet.setColumnWidth(16, 20*256);  //P列宽
    sheet.setColumnWidth(17, 20*256);  //Q列宽
  // 二、创建合并单元格对象
    // 2.1、首行留白，第二行标题行，第三行空白行，第四行小标题行
		var callRangeAddress10 = new CellRangeAddress(0,0,0,17);//起始行,结束行,起始列,结束列-首行留白
		var callRangeAddress20 = new CellRangeAddress(1,1,1,3);//起始行,结束行,起始列,结束列-第二行logo
		var callRangeAddress21 = new CellRangeAddress(1,1,6,12);//起始行,结束行,起始列,结束列-第二行标题
		var callRangeAddress30 = new CellRangeAddress(2,2,0,17);//起始行,结束行,起始列,结束列-第三行留白
		var callRangeAddress40 = new CellRangeAddress(3,3,0,17);//起始行,结束行,起始列,结束列-第四行小标题行
    // 2.2、第5行提货信息标题行，第2-12(B-L)列合并，第13-15(M-O)列合并-编号标题，第16-17(P-Q)列合并-编号数据
		var callRangeAddress50 = new CellRangeAddress(4,4,1,11);//起始行,结束行,起始列,结束列
		var callRangeAddress51 = new CellRangeAddress(4,4,12,14);//起始行,结束行,起始列,结束列
		var callRangeAddress52 = new CellRangeAddress(4,4,15,16);//起始行,结束行,起始列,结束列
    // 2.3、第6行提货地址行，第2(B)列-提货地址标题，第3-12(C-L)地址数据列，第13-17(M-Q)列合并-二维码图片
		var callRangeAddress60 = new CellRangeAddress(5,5,2,11);//起始行,结束行,起始列,结束列
		// 2.4、第7行提货时间行，第2(B)列-提货时间标题，第3-12(C-L)时间数据列，第13-17(M-Q)列合并-二维码图片
		var callRangeAddress70 = new CellRangeAddress(6,6,2,11);//起始行,结束行,起始列,结束列
		// 2.5、第8行提货联系人行，第2(B)列-提货联系人标题列，第3-12(C-L)联系人数据列，第13-17(M-Q)列合并-二维码图片
		var callRangeAddress80 = new CellRangeAddress(7,7,2,11);//起始行,结束行,起始列,结束列
		// 2.6、第9行送货信息标题行，第2-12(B-L)列合并，第13-17(M-Q)列合并-二维码图片
		var callRangeAddress90 = new CellRangeAddress(8,8,1,11);//起始行,结束行,起始列,结束列
    // 2.7、第10行送货地址行，第2(B)列-送货地址标题，第3-12(C-L)地址数据行，第13-17(M-Q)列合并-二维码图片
		var callRangeAddress100 = new CellRangeAddress(9,9,2,11);//起始行,结束行,起始列,结束列
		// 2.8、第11行送货联系人行，第2(B)列-送货联系人标题，第3-12(C-L)联系人数据行，第13-17(M-Q)列合并-二维码图片
		var callRangeAddress110 = new CellRangeAddress(10,10,2,11);//起始行,结束行,起始列,结束列
		// 2.9、第12行货物信息总标题行，第2-17(B-Q)列合并
		var callRangeAddress120 = new CellRangeAddress(11,11,1,16);//起始行,结束行,起始列,结束列
		// 2.10，第13-14行/列包含2-7/17(B-G/Q)、第2-5(B-E)列合并
		var callRangeAddress130 = new CellRangeAddress(12,13,1,4);//起始行,结束行,起始列,结束列
		var callRangeAddress131 = new CellRangeAddress(12,13,5,5);//起始行,结束行,起始列,结束列
		var callRangeAddress132 = new CellRangeAddress(12,13,6,6);//起始行,结束行,起始列,结束列
		var callRangeAddress133 = new CellRangeAddress(12,13,16,16);//起始行,结束行,起始列,结束列
			// 2.10.1、第13行，第10-15(J-O)列合并
			var callRangeAddress134 = new CellRangeAddress(12,12,9,14);//起始行,结束行,起始列,结束列
			// 2.10.2、第14行，第11-13(K-M)列合并，第14-15(N-O)列合并
			var callRangeAddress140 = new CellRangeAddress(13,13,10,12);//起始行,结束行,起始列,结束列
			var callRangeAddress141 = new CellRangeAddress(13,13,13,14);//起始行,结束行,起始列,结束列
    // 2.11、第15行开始货物明细数据行，第2-5(B-E)列合并，第11-13(K-M)列合并，第14-15(N-O)列合并
    // 2.12、货物明细行下一行-货物合计行，第2-5(B-E)列合并，第10-17(J-Q)列合并
    // 2.13、货物合计行下一行-备注行，第2-5(B-E)列合并，第6-17(F-Q)列合并
    // 2.14、货物备注行下一行-运输信息总标题行，第2-17(B-Q)列合并
    // 2.15、运输信息总标题下一行-运输信息标题行，第4-5(D-E)列合并，第6-8(F-H)列合并，第11-13(K-M)列合并，第14-15(N-O)列合并
    // 2.16、运输信息标题行下一行-运输信息数据行，第4-5(D-E)列合并，第6-8(F-H)列合并，第11-13(K-M)列合并，第14-15(N-O)列合并
    // 2.17、运输信息数据行下一行-脚注行，第2-17(B-Q)列合并
  // 三、设置style
  // 四、填充数据
}

function createLiaojianExcel(workbook,sheet,map) {
  // 一、创建合并单元格对象
    sheet.setColumnWidth(1, 12*256);  //A列宽
    sheet.setColumnWidth(2, 12*256);  //B列宽
    sheet.setColumnWidth(3, 12*256);  //C列宽
    sheet.setColumnWidth(4, 12*256);  //D列宽-一个字符256列宽-一个汉字占两个字符
    sheet.setColumnWidth(5, 12*256);  //E列宽
    sheet.setColumnWidth(6, 20*256);  //F列宽
    sheet.setColumnWidth(7, 20*256);  //G列宽
    sheet.setColumnWidth(8, 14*256);  //H列宽
    sheet.setColumnWidth(9, 20*256);  //I列宽
    sheet.setColumnWidth(10, 20*256);  //J列宽
    sheet.setColumnWidth(11, 20*256);  //K列宽
    sheet.setColumnWidth(12, 20*256);  //L列宽
    sheet.setColumnWidth(13, 20*256);  //M列宽
    sheet.setColumnWidth(14, 20*256);  //N列宽
    sheet.setColumnWidth(15, 20*256);  //O列宽
  // 二、创建合并单元格对象
    // 2.1、首行留白，第二行标题行，第三行空白行，第四行小标题行
    // 2.2、第5行提货信息标题行，第2-12(B-L)列合并，第13-15(M-O)列合并-编号标题，第16-17(P-Q)列合并-编号数据
    // 2.3、第6行提货地址行，第2(B)列-提货地址标题，第3-12(C-L)地址数据列，第13-17(M-Q)列合并-二维码图片
    // 2.4、第7行提货时间行，第2(B)列-提货时间标题，第3-12(C-L)时间数据列，第13-17(M-Q)列合并-二维码图片
    // 2.5、第8行提货联系人行，第2(B)列-提货联系人标题列，第3-12(C-L)联系人数据列，第13-17(M-Q)列合并-二维码图片
    // 2.6、第9行送货信息标题行，第2-12(B-L)列合并，第13-17(M-Q)列合并-二维码图片
    // 2.7、第10行送货地址行，第2(B)列-送货地址标题，第3-12(C-L)地址数据行，第13-17(M-Q)列合并-二维码图片
    // 2.8、第11行送货联系人行，第2(B)列-送货联系人标题，第3-12(C-L)联系人数据行，第13-17(M-Q)列合并-二维码图片
    // 2.9、第12行货物信息总标题行，第2-17(B-Q)列合并
    // 2.10，第13-14行/列包含2-7/17(B-G/Q)、第2-5(B-E)列合并
      // 2.10.1、第13行，第10-15(J-O)列合并
      // 2.10.2、第14行，第11-13(K-M)列合并，第14-15(N-O)列合并
    // 2.11、第15行开始货物明细数据行，第2-5(B-E)列合并，第11-13(K-M)列合并，第14-15(N-O)列合并
    // 2.12、货物明细行下一行-货物合计行，第2-5(B-E)列合并，第10-17(J-Q)列合并
    // 2.13、货物合计行下一行-备注行，第2-5(B-E)列合并，第6-17(F-Q)列合并
    // 2.14、货物备注行下一行-运输信息总标题行，第2-17(B-Q)列合并
    // 2.15、运输信息总标题下一行-运输信息标题行，第4-5(D-E)列合并，第6-8(F-H)列合并，第11-13(K-M)列合并，第14-15(N-O)列合并
    // 2.16、运输信息标题行下一行-运输信息数据行，第4-5(D-E)列合并，第6-8(F-H)列合并，第11-13(K-M)列合并，第14-15(N-O)列合并
    // 2.17、运输信息数据行下一行-脚注行，第2-17(B-Q)列合并
  // 三、设置style
  // 四、填充数据
}

function createCellStyleFun(workbook,is_bold,backgroundColor,fontColor,frame_left,frame_top,frame_right,frame_bottom,fontName,fontHeight) {
  var style = workbook.createCellStyle();

  style.setAlignment(HorizontalAlignment.CENTER); //水平居中
  style.setVerticalAlignment(VerticalAlignment.CENTER); //垂直居中
  style.setWrapText(true);//设置自动换行

  if (frame_top) {
    style.setBorderTop(BorderStyle.THIN);// 上边框
    // style.setBorderTop(BorderStyle.BORDER_THIN);// 上边框
  }
  if (frame_right) {
    style.setBorderRight(BorderStyle.THIN);// 右边框
  }
  if (frame_bottom) {
    style.setBorderBottom(BorderStyle.THIN);// 下边框
  }
  if (frame_left) {
    style.setBorderLeft(BorderStyle.THIN);// 左边框
  }

  if (backgroundColor == 'grey_25_percent') {
    //设置背景颜色
    style.setFillForegroundColor(IndexedColors.GREY_25_PERCENT.getIndex());
    style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
  }else if(backgroundColor == 'yellow'){
    style.setFillForegroundColor(IndexedColors.YELLOW.getIndex());
    style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
  }

  var font = workbook.createFont();  //创建字体
  if (is_bold) {  //是否加粗字体
    // font.setBoldweight(HSSFFont.BOLDWEIGHT_BOLD);
    font.setBold(true);
  }
  //默认字体为宋体
  font.setFontName(fontName);
  //设置字体大小
  font.setFontHeight(fontHeight);  //20=1
  // //设置字体颜色
  // font.setColor(IndexedColors.BLUE_GREY.getIndex());
  // //设置字体斜体
  // font.setItalic(true);
  // //设置字体下划线
  // font.setUnderline(Font.U_SINGLE);
  // //设置字体上标下标
  // font.setTypeOffset(Font.SS_SUPER);
  // //设置字体删除线
  // font.setStrikeout(true);
  style.setFont(font);

  return style;
}
