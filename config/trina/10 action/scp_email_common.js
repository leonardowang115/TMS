var System = Java.type("java.lang.System");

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
  common.getLogger("**********scp_email_common.js**********").info(msg);
}

// 订舱委托提醒邮件
common.designateServprovCreateEmail = function($,data,ob_gid_str){
  logmsg("============designateServprovCreateEmail===============");

  // 23-05-23 gaoyang 循环data查询明细的毛净体
  var sku_map = common.hashMap();
  for (var i = 0; i < data.length; i++) {
    logmsg("============data[i].type===============" + data[i].type);
    logmsg("============sku_map.get(data[i].type)===============" + sku_map.get(data[i].type));
    if (!sku_map.get(data[i].type)) {
      var map = common.hashMap();
      map.put("per_weight",0);
      map.put("per_volume",0);
      var sku_list = $.queryService.select("sku_package_v").eq("sku",data[i].type).findAll("sku","per_width","per_length","per_height","per_weight");
      if (sku_list.length > 0) {
        var per_weight = 0;
        var per_width = 0;
        var per_length = 0;
        var per_height = 0;
        for (var j = 0; j < sku_list.length; j++) {
          if (sku_list[j].per_weight > per_weight) {
            per_weight = sku_list[j].per_weight
          }
          if (sku_list[j].per_width > per_width) {
            per_width = sku_list[j].per_width
          }
          if (sku_list[j].per_length > per_length) {
            per_length = sku_list[j].per_length
          }
          if (sku_list[j].per_height > per_height) {
            per_height = sku_list[j].per_height
          }
        }
        var per_volume = parseFloat((per_width==null?0:parseFloat(per_width))*(per_length==null?0:parseFloat(per_length))*(per_height==null?0:parseFloat(per_height))).toFixed(4);
        map.per_weight = (per_weight==null?0:parseFloat(per_weight).toFixed(4));
        map.per_volume = per_volume;
        data[i].per_weight = (per_weight==null?0:parseFloat(per_weight).toFixed(4));
        data[i].per_volume = per_volume;
      }else {
        data[i].per_weight = 0;
        data[i].per_volume = 0;
      }
    }else {
      data[i].per_weight = sku_map.get(data[i].type).per_weight;
      data[i].per_volume = sku_map.get(data[i].type).per_volume;
    }
  }

  // 1、构造填入数据
  // 1.1、箱型箱量数据
  var box_sql = "select ob.order_base_xid,b.container_mode,b.container_quantity from tri_box_volume_line b left join tri_order_base ob on ob.order_base_gid = b.order_base_gid where b.order_base_gid in ("+ ob_gid_str +")";
  var box_data = $.queryService.jdbcTemplate.queryForList(box_sql);

  // 2、构造excel
  // 一、创建工作簿
  var workbook = new HSSFWorkbook();  //创建工作簿
  var sheet1 = workbook.createSheet('订舱需求信息'); //创建sheet页
  var sheet2 = workbook.createSheet('箱型箱量'); //创建sheet页
  sheet1.setColumnWidth(0, 16*256);  //列宽
  sheet1.setColumnWidth(1, 12*256);  //列宽
  sheet1.setColumnWidth(2, 12*256);  //列宽
  sheet1.setColumnWidth(3, 12*256);  //列宽
  sheet1.setColumnWidth(4, 12*256);  //列宽-一个字符256列宽-一个汉字占两个字符
  sheet1.setColumnWidth(5, 12*256);  //列宽
  sheet1.setColumnWidth(6, 12*256);  //列宽
  sheet1.setColumnWidth(7, 12*256);  //列宽
  sheet1.setColumnWidth(8, 12*256);  //列宽
  sheet1.setColumnWidth(9, 12*256);  //列宽
  sheet1.setColumnWidth(10, 12*256);  //列宽
  sheet1.setColumnWidth(11, 12*256);  //列宽
  sheet1.setColumnWidth(12, 12*256);  //列宽
  sheet1.setColumnWidth(13, 12*256);  //列宽
  sheet1.setColumnWidth(14, 12*256);  //列宽
  sheet1.setColumnWidth(15, 12*256);  //列宽
  sheet1.setColumnWidth(16, 12*256);  //列宽
  sheet1.setColumnWidth(17, 12*256);  //列宽
  sheet1.setColumnWidth(18, 12*256);  //列宽
  sheet1.setColumnWidth(19, 12*256);  //列宽
  sheet1.setColumnWidth(20, 12*256);  //列宽
  sheet1.setColumnWidth(21, 12*256);  //列宽
  sheet1.setColumnWidth(22, 12*256);  //列宽
  sheet1.setColumnWidth(23, 12*256);  //列宽
  sheet1.setColumnWidth(24, 16*256);  //列宽
  sheet1.setColumnWidth(25, 12*256);  //列宽
  sheet1.setColumnWidth(26, 18*256);  //列宽
  sheet1.setColumnWidth(27, 18*256);  //列宽
  sheet2.setColumnWidth(0, 16*256);  //列宽
  sheet2.setColumnWidth(1, 12*256);  //列宽
  sheet2.setColumnWidth(2, 12*256);  //列宽

  // 二、创建合并单元格对象
  // 三、设置style
  // 四、填充数据
    // a、首行数据
  var row0 = sheet1.createRow(0);  //第一行
  var cell0Value_list = ["基础订单号","销售区域","提单号","销售类型","客户名称","OPI NO","物流工作组","贸易条款","起运港","目的港","要求ETA","要求ETD","要求免箱期","委托货代","明细行号","LotNo","Type","Power","Qty","托数","GPI","片源","发货地名称","发货省份","发货城市","发货详细地址","发货联系人","发货联系人电话"];
  var value_title_list = ["order_base_xid","region","bl_no","channel","customer","opi_number","log_work_group","inco_term_gid","s_port","d_port","require_eta","require_etd","destination_port_free_date","servprov_xid","order_base_line_xid","lot_no","type","power","qty","pallets","gpi_no","pcs_source","location_xid","province_code","city","description","attribute2","attribute3"];
  var cell0Value_count = 0;
  var cell0Style1 = createCellStyleFun(workbook,false,'pale_blue','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
  var cell0Style2 = createCellStyleFun(workbook,false,'grey_25_percent','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
  cell0Value_list.forEach(function(cell0Value){
    var row0_cell = row0.createCell(cell0Value_count);  //第一行-列
    if(cell0Value_count>13){
      row0_cell.setCellStyle(cell0Style2);
    }else {
      row0_cell.setCellStyle(cell0Style1);
    }
    row0_cell.setCellValue(cell0Value);
    cell0Value_count++;
  })

  var sheet2_row0 = sheet2.createRow(0);  //第一行
  var value_title_list2 = ["order_base_xid","container_mode","container_quantity"];
  var cell0Style = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
  for (var i = 0; i < 3; i++) {
    var sheet2_row0_cell = sheet2_row0.createCell(i);
    sheet2_row0_cell.setCellStyle(cell0Style);
    if (i == 0) {
      sheet2_row0_cell.setCellValue("基础订单号");
    }else if (i == 1) {
      sheet2_row0_cell.setCellValue("箱型");
    }else {
      sheet2_row0_cell.setCellValue("箱量");
    }
  }
    // b、数据行
  var rowNum = 1;
  var cellStyle = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220);
  for (var i = 0; i < data.length; i++) {
     // 创建数据行对象
    var rown = sheet1.createRow(rowNum);
    // 根据顺序设置style及填写数据
    for (var k = 0; k < value_title_list.length; k++) {
      var rown_cellk = rown.createCell(k);
      rown_cellk.setCellStyle(cellStyle);
      logmsg("=======value_title_list[k]========" + value_title_list[k])
      logmsg("==========data[i]=========" + data[i])
      logmsg("==========data[i].get(value_title_list[k])=======" + data[i].get(value_title_list[k]))
      if (value_title_list[k]=='qty' || value_title_list[k]=='power' || value_title_list[k]=='pallets'){
        var value = _isNullOrEmpty(data[i].get(value_title_list[k])) ? '' : data[i].get(value_title_list[k]);
      }else{
        var value = _isNullOrEmpty(data[i].get(value_title_list[k])) ? '' : data[i].get(value_title_list[k]).toString();
      }
      logmsg("==========value=========" + value)
      rown_cellk.setCellValue(value);
    }
    rowNum++;
  }
  var rowNum2 = 1;
  for (var i = 0; i < box_data.length; i++) {
     // 创建数据行对象
    var rown = sheet2.createRow(rowNum2);
    // 根据顺序设置style及填写数据
    for (var k = 0; k < value_title_list2.length; k++) {
      var rown_cellk2 = rown.createCell(k);
      rown_cellk2.setCellStyle(cellStyle);
      logmsg("=======value_title_list2[k]========" + value_title_list2[k])
      logmsg("==========box_data[i]=========" + box_data[i])
      logmsg("==========box_data[i].get(value_title_list2[k])=======" + box_data[i].get(value_title_list2[k]))
      var value = _isNullOrEmpty(box_data[i].get(value_title_list2[k])) ? '' : box_data[i].get(value_title_list2[k]).toString();
      logmsg("==========value=========" + value)
      rown_cellk2.setCellValue(value);
    }
    rowNum2++;
  }

  // 返回文件信息
  var outstream = new ByteArrayOutputStream();
  workbook.write(outstream);
  workbook.close();
  var file_return = common.hashMap();
  file_return.put("filename","123.xls");
  file_return.put("outstream",outstream);
  return file_return;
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
  }else if (backgroundColor == 'pale_blue') {
    style.setFillForegroundColor(IndexedColors.PALE_BLUE.getIndex());
    style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
  }else if (backgroundColor == 'light_turquoise') {
    style.setFillForegroundColor(IndexedColors.LIGHT_TURQUOISE.getIndex());
    style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
  }else if (backgroundColor == 'light_orange') {
    style.setFillForegroundColor(IndexedColors.LIGHT_ORANGE.getIndex());
    style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
  }else if (backgroundColor == 'tan') {
    style.setFillForegroundColor(IndexedColors.TAN.getIndex());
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

// eta修改超过三天预警邮件
common.overseaEtaChangeEmail = function($,data){
  // 1、构造填入数据

  // 2、构造excel
  // 一、创建工作簿
  var workbook = new HSSFWorkbook();  //创建工作簿
  var sheet1 = workbook.createSheet('sheet1'); //创建sheet页
  sheet1.setColumnWidth(0, 12*256);  //列宽
  sheet1.setColumnWidth(1, 12*256);  //列宽
  sheet1.setColumnWidth(2, 12*256);  //列宽
  sheet1.setColumnWidth(3, 12*256);  //列宽
  sheet1.setColumnWidth(4, 12*256);  //列宽-一个字符256列宽-一个汉字占两个字符
  sheet1.setColumnWidth(5, 12*256);  //列宽
  sheet1.setColumnWidth(6, 16*256);  //列宽
  sheet1.setColumnWidth(7, 16*256);  //列宽
  sheet1.setColumnWidth(8, 16*256);  //列宽
  sheet1.setColumnWidth(9, 18*256);  //列宽

  // 二、创建合并单元格对象
  // 三、设置style
  // 四、填充数据
    // a、首行数据
  var row0 = sheet1.createRow(0);  //第一行
  var cell0Value_list = ["基础订单号","OPI NO.","委托货代","提单号","船公司","船名船次","预计开船时间","实际开船时间","原预计到港时间","当前预计到港时间","项目名称","起运港","目的港"];
  var value_title_list = ["order_base_xid","opi_number","servprov_xid","attribute1","vessel_xid","attribute8","etd","atd","origin_eta","eta","customer","portofl","portofd"];
  var cell0Value_count = 0;
  var cell0Style1 = createCellStyleFun(workbook,false,'pale_blue','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
  var cell0Style2 = createCellStyleFun(workbook,false,'tan','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
  cell0Value_list.forEach(function(cell0Value){
    var row0_cell = row0.createCell(cell0Value_count);  //第一行-列
    if(cell0Value_count>7){
      row0_cell.setCellStyle(cell0Style2);
    }else {
      row0_cell.setCellStyle(cell0Style1);
    }
    row0_cell.setCellValue(cell0Value);
    cell0Value_count++;
  })
    // b、数据行
  var rowNum = 1;
  var cellStyle = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220);
  for (var i = 0; i < data.length; i++) {
     // 创建数据行对象
    var rown = sheet1.createRow(rowNum);
    // 根据顺序设置style及填写数据
    for (var k = 0; k < value_title_list.length; k++) {
      var rown_cellk = rown.createCell(k);
      rown_cellk.setCellStyle(cellStyle);
      logmsg("=======value_title_list[k]========" + value_title_list[k])
      logmsg("==========data[i]=========" + data[i])
      logmsg("==========data[i].get(value_title_list[k])=======" + data[i].get(value_title_list[k]))
      var value = _isNullOrEmpty(data[i].get(value_title_list[k])) ? '' : data[i].get(value_title_list[k]).toString();
      logmsg("==========value=========" + value)
      // 230524 gaoyang 增加客户、起运港、目的港
      if (value_title_list[k] == 'customer' && value == '') {
        value = _isNullOrEmpty(data[i].get("terminal_customer")) ? '' : data[i].get("terminal_customer").toString();
      }else if (value_title_list[k] == 'portofl' || value_title_list[k] == 'portofd') {
        value = value.toString().replace('TRINA.','');
      }
      rown_cellk.setCellValue(value);
    }
    rowNum++;
  }

  // 返回文件信息
  var outstream = new ByteArrayOutputStream();
  workbook.write(outstream);
  workbook.close();
  var file_return = common.hashMap();
  file_return.put("filename","123.xls");
  file_return.put("outstream",outstream);
  return file_return;
}

// eta修改超过三天预警邮件
common.overseaEtaChangeEmailSend = function($,data,ob_gid_list,ship_gid_list) {
  // System.getProperties().setProperty("mail.mime.splitlongparameters", "false");
  var set = new java.util.HashSet();
  var work_group_list = new java.util.HashSet();
	var otmHost = $.preferenceService.getString("OtmHost", null, null);
  // 1、构造excel数据
  // 1.1、如果data有数据，则直接使用data作为excel数据集，否则则根据ob_gid和ship_gid分别查询基础订单或运单的报警情况
  if (_isNullOrEmpty(data) || data.length <= 0) {
    data = common.arrayList();
    if (!_isNullOrEmpty(ob_gid_list) && ob_gid_list.length > 0) {
      // 基础订单gid有值，则查询基础订单ETA的报警情况
      // 基础订单报警情况，需要根据船期修改记录查询最近两条记录的ETA，是否相差3天判断
      // I、查询船期修改记录
      for (var i = 0; i < ob_gid_list.length; i++) {
        var ob_gid = ob_gid_list[i];
        // ["order_base_xid","opi_number","servprov_xid","attribute1","vessel_xid","attribute8","etd","atd","origin_eta","eta","customer","portofl","portofd"];
        var ob_sql = "select ob.order_base_xid as order_base_xid,ob.opi_number as opi_number,nvl2(ob.servprov_gid,replace(ob.servprov_gid,'TRINA.',''),'') as servprov_xid,ob.bl_no as attribute1,ob.inspection_number as vessel_xid,ob.m_vsl_voy as attribute8,(ob.etd + 1/3) as etd,(ob.actual_sail_time + 1/3) as atd,(ob.eta + 1/3) as eta,(a.eta + 1/3) as origin_eta,ob.customer,ob.terminal_customer,ob.port_of_load_location_gid as portofl,ob.port_of_dis_location_gid as portofd from tri_shipping_date_log a left join tri_order_base ob on ob.order_base_gid = a.order_base_gid where ob.order_base_gid = '"+ ob_gid +"' order by a.insert_date desc";
        logmsg("================ob_sql===========" + ob_sql)
        var ob_list = $.queryService.jdbcTemplate.queryForList(ob_sql);
        logmsg("================ob_list===========" + ob_list)
        if (ob_list.size() > 1) {
          // II、有两条记录才判断和处理
          logmsg("================ob_list[1].eta===========" + ob_list[1].eta)
          logmsg("================ob_list[1].origin_eta===========" + ob_list[1].origin_eta)
          var date_check = ((new Date(ob_list[1].eta).getTime() - new Date(ob_list[1].origin_eta).getTime())/(1000*24*60*60)).toFixed(4);
          logmsg("================date_check===========" + date_check)
          if (date_check <= -3 || date_check >= 3) {
            // III、记录data
            data.add(ob_list[1]);
            // IV、记录发起该单订舱委托的人员用户id
            var booking_user_sql = "select insert_user from tri_bl_event where order_base_gid = '"+ ob_gid +"' and bl_event_code = 'booking_commission' order by insert_date desc";
            logmsg("==========booking_user_sql=========");
            var booking_user = $.queryService.jdbcTemplate.queryForList(booking_user_sql);
            if (booking_user.size() > 0) {
              set.add(booking_user[0].insert_user);
            }
          }
        }
      }
    }else if (!_isNullOrEmpty(ship_gid_list) && ship_gid_list.length > 0) {
      // 基础订单gid无值，运单gid有值，则查询运单ETA的报警情况
      // 运单报警情况，需要根据新ETA和原ETA判断，是否相差三天，报警后更新原ETA字段值为新ETA
      // I、根据运单号查询对应的eta时间以及原始eta时间，且相差大于三天的
      var ship_gid_str = '';
      for (var i = 0; i < ship_gid_list.length; i++) {
        var ship_gid = ship_gid_list[i];
        if (i == 0) {
          ship_gid_str = "'" + ship_gid + "'";
        }else {
          ship_gid_str = ship_gid_str + ",'" + ship_gid + "'";
        }
      }
      // ["order_base_xid","opi_number","servprov_xid","attribute1","vessel_xid","attribute8","etd","atd","origin_eta","eta","customer","portofl","portofd"];
      var ship_sql = "select nvl2(ship.order_base_gid,replace(ship.order_base_gid,'TRINA.',''),'') as order_base_xid,ship.attribute2 as opi_number,nvl2(ship.servprov_gid,replace(ship.servprov_gid,'TRINA.',''),'') as servprov_xid,ship.attribute1 as attribute1,nvl2(ship.vessel_gid,replace(ship.vessel_gid,'TRINA.',''),'') as vessel_xid,ship.attribute8 as attribute8,(ship.attribute_date6 + 1/3) as etd,(ship.attribute_date7 + 1/3) as atd,(ship.ATTRIBUTE_DATE8_ORI + 1/3) as origin_eta,(ship.ATTRIBUTE_DATE8 + 1/3) as eta,orr.port_of_load_location_gid as portofl,orr.port_of_dis_location_gid as portofd,orr.attribute6 as customer from shipment ship left join order_movement om on om.shipment_gid = ship.shipment_gid left join order_release orr on orr.order_release_gid = om.order_release_gid where ship.shipment_gid in ("+ ship_gid_str +") and abs(nvl2(to_number(to_date(to_char(ship.ATTRIBUTE_DATE8,'yyyy-mm-dd hh24:mi:ss'),'yyyy-mm-dd hh24:mi:ss') - to_date(to_char(ship.ATTRIBUTE_DATE8_ORI,'yyyy-mm-dd hh24:mi:ss'),'yyyy-mm-dd hh24:mi:ss')),round(to_number(to_date(to_char(ship.ATTRIBUTE_DATE8,'yyyy-mm-dd hh24:mi:ss'),'yyyy-mm-dd hh24:mi:ss') - to_date(to_char(ship.ATTRIBUTE_DATE8_ORI,'yyyy-mm-dd hh24:mi:ss'),'yyyy-mm-dd hh24:mi:ss')),2),0)) >= 3";
      var ship_list = $.queryService.jdbcTemplate.queryForList(ship_sql);
      if (ship_list.size() > 0) {
        // II、有数据，则根据提单号去重，同一提单号仅取其中一条
        var map_group_by_bl = common.hashMap();
        for (var i = 0; i < ship_list.length; i++) {
          var bl_no = ship_list[i].attribute1;
          if (!map_group_by_bl[bl_no]) {
            map_group_by_bl[bl_no] = ship_list[i];
          }
        }
        // III、记录至data数据集中
        for (var key in map_group_by_bl) {
          data.add(map_group_by_bl.get(key));
        }
        // IV、记录发起该单订舱委托的人员用户id
        var booking_user_sql = "select insert_user,log_work_group from shipment where shipment_gid in ("+ "select shipment_gid from shipment where shipment_gid in ("+ ship_gid_str +") and abs(nvl2(to_number(to_date(to_char(ATTRIBUTE_DATE8,'yyyy-mm-dd hh24:mi:ss'),'yyyy-mm-dd hh24:mi:ss') - to_date(to_char(ATTRIBUTE_DATE8_ORI,'yyyy-mm-dd hh24:mi:ss'),'yyyy-mm-dd hh24:mi:ss')),round(to_number(to_date(to_char(ATTRIBUTE_DATE8,'yyyy-mm-dd hh24:mi:ss'),'yyyy-mm-dd hh24:mi:ss') - to_date(to_char(ATTRIBUTE_DATE8_ORI,'yyyy-mm-dd hh24:mi:ss'),'yyyy-mm-dd hh24:mi:ss')),2),0)) >= 3 "    +") group by insert_user,log_work_group";
        logmsg("==========booking_user_sql=========" + booking_user_sql);
        var booking_user = $.queryService.jdbcTemplate.queryForList(booking_user_sql);
        logmsg("==========booking_user=========" + booking_user);
        for (var k = 0; k < booking_user.length; k++) {
          set.add(booking_user[k].insert_user);
          if (!_isNullOrEmpty(booking_user[k].log_work_group)) {
            work_group_list.add(booking_user[k].log_work_group);
          }
        }
        logmsg("==========set1=========" + set);
        logmsg("==========work_group_list1=========" + work_group_list);
      }
    }else {
      throw '程序出错，无数据，请联系管理员处理'
    }
  }
  if (data.length > 0) {
    // 230524 gaoyang 获取项目名拼接字符串，用于文件名和邮件主题
    var customer_name = '';
    var customer_name_hashset=new java.util.HashSet()
    for (var k = 0; k < data.length; k++) {
      var data_customer = _isNullOrEmpty(data[k].customer) ? (_isNullOrEmpty(data[k].terminal_customer) ? '' : data[k].terminal_customer) : data[k].customer;
      if (data_customer == '') {
        continue;
      }else {
        /*if (customer_name == '') {
          customer_name = data_customer;
        }else {
          customer_name = customer_name + '/' + data_customer
        }*/
        customer_name_hashset.add(data_customer)
      }
    }
    if (customer_name_hashset.size()>0){
      customer_name=customer_name_hashset.toString().replace("[","").replace("]","").replaceAll(",","/")
    }
    // 2、构造邮件
    // 2.1、标题
    var title=(customer_name == '') ? "船期延迟提醒邮件" : ("船期延迟提醒邮件-"+customer_name);
    // 2.2、正文
    var content=(customer_name == '') ? "船期延迟提醒邮件" : ("船期延迟提醒邮件-"+customer_name);
    // content = content + "<table cellspacing='0' cellpadding='0' border='1px'><tr><th>基础订单号</th><th>销售区域</th><th>销售类型</th><th>客户名称</th><th>合同PI</th><th>物流工作组</th><th>贸易条款</th><th>起运港</th><th>目的港</th><th>要求ETA</th><th>要求ETD</th><th>要求免箱期</th><th>委托货代</th><th>明细行号</th><th>LotNo</th><th>CTR</th><th>Type</th><th>Power</th><th>Qty</th><th>发货地名称</th><th>发货省份</th><th>发货城市</th><th>发货详细地址</th><th>发货联系人</th><th>发货联系人电话</th></tr>"
    // for (var k = 0; k < data.length; k++) {
      //   content = content + "<tr><td>"+ data[k].order_base_xid +"</td><td>"+ data[k].sales_area +"</td><td>"+ data[k].channel +"</td><td>"+ data[k].customer +"</td><td>"+ data[k].pi_number +"</td><td>"+ data[k].log_work_group +"</td><td>"+ data[k].inco_term_gid +"</td><td>"+ data[k].s_port +"</td><td>"+ data[k].d_port +"</td><td>"+ data[k].require_etd +"</td><td>"+ data[k].require_eta +"</td><td>"+ data[k].destination_port_free_date +"</td><td>"+ data[k].servprov_xid +"</td><td>"+ data[k].order_base_line_xid +"</td><td>"+ data[k].lot_no +"</td><td>"+ data[k].ctr +"</td><td>"+ data[k].type +"</td><td>"+ data[k].power +"</td><td>"+ data[k].qty +"</td><td>"+ data[k].location_xid +"</td><td>"+ data[k].province_code +"</td><td>"+ data[k].city +"</td><td>"+ data[k].description +"</td><td>"+ data[k].attribute2 +"</td><td>"+ data[k].attribute3 +"</td></tr>";
      // }
      // content = content + "</table>"
      // content = content + "谢谢！"

      // 2.3、邮箱列表
      var emailList = common.arrayList();//接收邮箱列表

      // emailList.add("ian.gao@greaconsulting.com");//gaoyang
      // emailList.add("winfield.zhou@greaconsulting.com");//zhouwenfei
      logmsg("==========set2=========" + set);
      logmsg("==========work_group_list2=========" + work_group_list);
      if (work_group_list.size() > 0) {
        var work_group_list1 = common.arrayList();
        work_group_list.forEach(function(setr){
          work_group_list1.add(setr)
        })
        var basemodel_list = $.queryService.select("basemodel").eq("query_type","WORK_GROUP").in("des",work_group_list1).findAll();
        var basemodel_id_list=common.arrayList()
        if (basemodel_list.length){
          basemodel_list.forEach(function (basemodel) {
            basemodel_id_list.add(basemodel.id)
          })
          var user_list=$.queryService.select("basemodel_line").in("basemodel_id",basemodel_id_list).findAll("gl_user_gid")
          if (user_list.length){
            var user_id_list=common.arrayList()
            user_list.forEach(function (user) {
              user_id_list.add(user.gl_user_gid)
            })
            var user_email_list=$.queryService.select("basemodel").eq("query_type","user_email").in("sou1",user_id_list).findAll("des")
            if (user_email_list.length){
              user_email_list.forEach(function (user_email) {
                emailList.add(user_email.des)
              })
            }
            logmsg("========物流工作组对应的邮件为"+common.toJson(user_email_list))
          }
        }
      }else {
        if (set.size() > 0) {
          var set1 = common.arrayList();
          set.forEach(function(setr){
            set1.add(setr)
          })
          var basemodel_list = $.queryService.select("basemodel").eq("query_type","user_email").in("sou1",set1).findAll();
          if (basemodel_list.size() <= 0) {
            throw '未查询到收件人'+ set1 +'，请先维护[user_email]基础数据';
          }else {
            for (var k = 0; k < basemodel_list.length; k++) {
              emailList.add(basemodel_list[k].des);
            }
          }
        }else {
          throw '未查询到收件人，请刷新后重试'
        }
      }
      logmsg("emailList=============" + emailList);

      var file_return = common.overseaEtaChangeEmail($,data);

      // var fileName = "船期延迟提醒邮件.xls"
      //var fileName= ((customer_name == '') ? "船期延迟提醒邮件.xls" : ("船期延迟提醒邮件-"+customer_name+".xls"));
      var fileName= ((customer_name == '') ? "船期延迟提醒邮件.xls" : ("船期延迟提醒邮件-"+common.formatDateTime(common.now(), "yyyy-MM-dd")+".xls"));
      if (otmHost.indexOf('otm.trinasolar')<0) {
        // title="船期延迟提醒邮件(测试)";
        // fileName = "船期延迟提醒邮件(测试).xls"
        title = title + "(测试)";
        //fileName=((customer_name == '') ? "船期延迟提醒邮件.xls" : ("船期延迟提醒邮件-"+customer_name+"(测试).xls"));
        fileName=((customer_name == '') ? "船期延迟提醒邮件.xls" : ("船期延迟提醒邮件-"+common.formatDateTime(common.now(), "yyyy-MM-dd")+"(测试).xls"));
      }
      common.sendEmailWithFile($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, "", title, content, file_return, fileName);
  }
}
//发货通知——自提车辆邮件提醒
common.pickupVehicleEmail = function($,data,s_gid_str){
  // 1、构造填入数据
  // 1.1、字体车辆信息
  var car_sql = "select s.shipping_advice_xid,p.truck_no,p.driver,p.driver_tel,p.early_pickup_date,p.remark from tri_pickup_vehicle p left join tri_shipping_advice s on s.shipping_advice_gid = p.shipping_advice_gid where p.shipping_advice_gid in ("+ s_gid_str +")";
  var car_data = $.queryService.jdbcTemplate.queryForList(car_sql);
  // 2、构造excel
  // 一、创建工作簿
  var workbook = new HSSFWorkbook();  //创建工作簿
  var sheet1 = workbook.createSheet('发货通知信息'); //创建sheet页
  var sheet2 = workbook.createSheet('车辆信息'); //创建sheet页
  sheet1.setColumnWidth(0, 16*256);  //列宽
  sheet1.setColumnWidth(1, 12*256);  //列宽
  sheet1.setColumnWidth(2, 12*256);  //列宽
  sheet1.setColumnWidth(3, 12*256);  //列宽-一个字符256列宽-一个汉字占两个字符
  sheet1.setColumnWidth(4, 12*256);  //列宽
  sheet1.setColumnWidth(5, 16*256);  //列宽
  sheet1.setColumnWidth(6, 26*256);  //列宽
  sheet1.setColumnWidth(7, 18*256);  //列宽
  sheet1.setColumnWidth(8, 12*256);  //列宽
  sheet1.setColumnWidth(9, 12*256);  //列宽
  sheet1.setColumnWidth(10, 18*256);  //列宽
  sheet1.setColumnWidth(11, 24*256);  //列宽
  sheet1.setColumnWidth(12, 26*256);  //列宽
  sheet1.setColumnWidth(13, 12*256);  //列宽
  sheet1.setColumnWidth(14, 26*256);  //列宽
  sheet1.setColumnWidth(15, 12*256);  //列宽
  sheet1.setColumnWidth(16, 26*256);  //列宽
  sheet1.setColumnWidth(17, 12*256);  //列宽
  sheet1.setColumnWidth(18, 26*256);  //列宽
  sheet1.setColumnWidth(19, 12*256);  //列宽
  sheet1.setColumnWidth(20, 26*256);  //列宽
  sheet1.setColumnWidth(21, 12*256);  //列宽
  sheet1.setColumnWidth(22, 16*256);  //列宽
  sheet1.setColumnWidth(23, 12*256);  //列宽
  sheet1.setColumnWidth(24, 12*256);  //列宽
  sheet1.setColumnWidth(25, 16*256);  //列宽
  sheet1.setColumnWidth(26, 26*256);  //列宽
  sheet1.setColumnWidth(27, 12*256);  //列宽
  sheet1.setColumnWidth(28, 16*256);  //列宽
  sheet1.setColumnWidth(29, 16*256);  //列宽
  sheet1.setColumnWidth(30, 16*256);  //列宽
  sheet1.setColumnWidth(31, 18*256);  //列宽
  sheet1.setColumnWidth(32, 12*256);  //列宽
  sheet1.setColumnWidth(33, 26*256);  //列宽
  sheet1.setColumnWidth(34, 16*256);  //列宽
  sheet1.setColumnWidth(35, 16*256);  //列宽
  sheet1.setColumnWidth(36, 16*256);  //列宽
  sheet1.setColumnWidth(37, 26*256);  //列宽
  sheet1.setColumnWidth(38, 12*256);  //列宽
  sheet1.setColumnWidth(39, 12*256);  //列宽
  sheet1.setColumnWidth(40, 24*256);  //列宽
  sheet1.setColumnWidth(41, 12*256);  //列宽
  sheet1.setColumnWidth(42, 12*256);  //列宽
  sheet1.setColumnWidth(43, 12*256);  //列宽
  sheet1.setColumnWidth(44, 30*256);  //列宽
  sheet1.setColumnWidth(45, 16*256);  //列宽
  sheet1.setColumnWidth(46, 16*256);  //列宽
  sheet1.setColumnWidth(47, 12*256);  //列宽
  sheet1.setColumnWidth(48, 12*256);  //列宽
  sheet1.setColumnWidth(49, 12*256);  //列宽
  sheet1.setColumnWidth(50, 12*256);  //列宽
  sheet1.setColumnWidth(51, 12*256);  //列宽
  sheet1.setColumnWidth(52, 18*256);  //列宽
  sheet1.setColumnWidth(53, 12*256);  //列宽
  sheet1.setColumnWidth(54, 12*256);  //列宽
  sheet1.setColumnWidth(55, 12*256);  //列宽
  sheet1.setColumnWidth(56, 12*256);  //列宽
  sheet2.setColumnWidth(0, 16*256);  //列宽
  sheet2.setColumnWidth(1, 12*256);  //列宽
  sheet2.setColumnWidth(2, 12*256);  //列宽
  sheet2.setColumnWidth(3, 14*256);  //列宽
  sheet2.setColumnWidth(4, 16*256);  //列宽
  sheet2.setColumnWidth(5, 50*256);  //列宽
  // 二、创建合并单元格对象
  // 三、设置style
  // 四、填充数据
  // a、首行数据订单类型
  var row0 = sheet1.createRow(0);  //第一行
  var cell0Value_list = ["发货通知单号","订单类型","销售区域","Region","销售类型","销售确认季度","通知创建日期","销售员负责区域","客户名称","运输方式","合同PI","物流工作组","计划放货日期","销售员","发货通知行号","发货库区","产品","功率","柜号","CTR","Qty","账套","目的港","BU","贸易条款","客户贸易条款","原始收货仓库","外部SO","外部SO行号","内部SO","内部SO行号","埃及海关要求","交易路径","要求交货日期","签收人","联系方式","最大车型","每天到货量","能否混装","保税状态","GPI","拼柜号","实际发货区域","备注","Busbar","Color","电流分档","端子","片源","入区PI","收货省份","收货城市","收货详细地址","每托片数","托盘数","大小包装","免费片数"];
  var value_title_list = ["shipping_advice_xid","order_type","sales_area","region","channel","rr_quarter","create_date","salesman_responsible_area","customer","transport_mode","pi_number","log_work_group","plan_arrange_date","saler","shipping_advice_line_xid","reservoir_area","type","power","lot_no","ctr","qty","ac_set","destination_port","bu","inco_term_gid","customer_inco_term_gid","ori_receiving_warehouse","out_so","out_so_line_no","so","so_line_no","acid","sales_path","required_delivery_date","consignee_name","tel","max_model","arrival_quantity","is_mixed_label","bonded_status","customer_pi_number","lcl_no","actual_source_location","remark","busbar","color","current_grading","terminal","pcs_source","inbound_pi","receiving_province","receiving_city","destination","qty_per_pallet","pallets","package","free_qty"];
  var cell0Value_count = 0;
  var cell0Style1 = createCellStyleFun(workbook,false,'pale_blue','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
  var cell0Style2 = createCellStyleFun(workbook,false,'tan','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
  cell0Value_list.forEach(function(cell0Value){
    var row0_cell = row0.createCell(cell0Value_count);  //第一行-列
    if(cell0Value_count>13){
      row0_cell.setCellStyle(cell0Style2);
    }else {
      row0_cell.setCellStyle(cell0Style1);
    }
    row0_cell.setCellValue(cell0Value);
    cell0Value_count++;
  })
  var sheet2_row0 = sheet2.createRow(0);  //第一行
  var cell0Value_list2 = ["发货通知单号","车牌号","司机","联系方式","预计提货时间","备注"]
  var value_title_list2 = ["shipping_advice_xid","truck_no","driver","driver_tel","early_pickup_date","remark"];
  var sheet2_cell0Value_count = 0;
  var cell0Style = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
  cell0Value_list2.forEach(function(cell0Value2){
    var sheet2_row0_cell = sheet2_row0.createCell(sheet2_cell0Value_count);  //第一行-列
    if(sheet2_cell0Value_count<6){
      sheet2_row0_cell.setCellStyle(cell0Style)
    }
    sheet2_row0_cell.setCellValue(cell0Value2);
    sheet2_cell0Value_count++;
  })
  // b、数据行
  var rowNum = 1;
  var cellStyle = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220);
  for (var i = 0; i < data.length; i++) {
    // 创建数据行对象
    var rown = sheet1.createRow(rowNum);
    // 根据顺序设置style及填写数据
    for (var k = 0; k < value_title_list.length; k++) {
      var rown_cellk = rown.createCell(k);
      rown_cellk.setCellStyle(cellStyle);
      logmsg("=======value_title_list[k]========" + value_title_list[k])
      logmsg("==========data[i]=========" + data[i])
      logmsg("==========data[i].get(value_title_list[k])=======" + data[i].get(value_title_list[k]))
      var value = _isNullOrEmpty(data[i].get(value_title_list[k])) ? '' : data[i].get(value_title_list[k]).toString();
      logmsg("==========value=========" + value)
      rown_cellk.setCellValue(value);
    }
    rowNum++;
  }
  var rowNum2 = 1;
  for (var i = 0; i < car_data.length; i++) {
    // 创建数据行对象
    var rown = sheet2.createRow(rowNum2);
    // 根据顺序设置style及填写数据
    for (var k = 0; k < value_title_list2.length; k++) {
      var rown_cellk2 = rown.createCell(k);
      rown_cellk2.setCellStyle(cellStyle);
      logmsg("=======value_title_list2[k]========" + value_title_list2[k])
      logmsg("==========car_data[i]=========" + car_data[i])
      logmsg("==========car_data[i].get(value_title_list2[k])=======" + car_data[i].get(value_title_list2[k]))
      var value = _isNullOrEmpty(car_data[i].get(value_title_list2[k])) ? '' : car_data[i].get(value_title_list2[k]).toString();
      logmsg("==========value=========" + value)
      rown_cellk2.setCellValue(value);
    }
    rowNum2++;
  }
// 返回文件信息
  var outstream = new ByteArrayOutputStream();
  workbook.write(outstream);
  workbook.close();
  var file_return = common.hashMap();
  file_return.put("filename","123.xls");
  file_return.put("outstream",outstream);
  return file_return;
}

// 订舱确认提醒邮件附件
common.construction_of_customs_attachments = function($,data,ob_gid_str){
  // 1、构造填入数据

  // 2、构造excel
  // 一、创建工作簿
  var workbook = new HSSFWorkbook();  //创建工作簿
  var sheet1 = workbook.createSheet('订舱确认'); //创建sheet页
  sheet1.setColumnWidth(0, 18*256);  //列宽
  sheet1.setColumnWidth(1, 16*256);  //列宽
  sheet1.setColumnWidth(2, 16*256);  //列宽
  sheet1.setColumnWidth(3, 20*256);  //列宽-一个字符256列宽-一个汉字占两个字符
  sheet1.setColumnWidth(4, 20*256);  //列宽
  sheet1.setColumnWidth(5, 16*256);  //列宽
  sheet1.setColumnWidth(6, 16*256);  //列宽
  sheet1.setColumnWidth(7, 16*256);  //列宽
  sheet1.setColumnWidth(8, 16*256);  //列宽
  sheet1.setColumnWidth(9, 16*256);  //列宽
  sheet1.setColumnWidth(10, 16*256);  //列宽
  sheet1.setColumnWidth(11, 16*256);  //列宽
  sheet1.setColumnWidth(12, 16*256);  //列宽
  sheet1.setColumnWidth(13, 16*256);  //列宽
  sheet1.setColumnWidth(14, 16*256);  //列宽
  sheet1.setColumnWidth(15, 16*256);  //列宽
  sheet1.setColumnWidth(16, 16*256);  //列宽
  sheet1.setColumnWidth(17, 16*256);  //列宽
  sheet1.setColumnWidth(18, 16*256);  //列宽
  sheet1.setColumnWidth(19, 16*256);  //列宽
  sheet1.setColumnWidth(20, 16*256);  //列宽
  sheet1.setColumnWidth(21, 16*256);  //列宽
  sheet1.setColumnWidth(22, 16*256);  //列宽
  sheet1.setColumnWidth(23, 26*256);  //列宽
  sheet1.setColumnWidth(24, 16*256);  //列宽
  sheet1.setColumnWidth(25, 16*256);  //列宽
  sheet1.setColumnWidth(26, 16*256);  //列宽
  sheet1.setColumnWidth(27, 16*256);  //列宽
  sheet1.setColumnWidth(28, 16*256);  //列宽
  sheet1.setColumnWidth(29, 16*256);  //列宽
  sheet1.setColumnWidth(30, 12*256);  //列宽
  sheet1.setColumnWidth(31, 16*256);  //列宽
  sheet1.setColumnWidth(32, 16*256);  //列宽
  sheet1.setColumnWidth(33, 46*256);  //列宽
  sheet1.setColumnWidth(34, 16*256);  //列宽
  sheet1.setColumnWidth(35, 16*256);  //列宽
  sheet1.setColumnWidth(36, 16*256);  //列宽
  sheet1.setColumnWidth(37, 16*256);  //列宽
  sheet1.setColumnWidth(38, 16*256);  //列宽
  // 二、创建合并单元格对象
  // 三、设置style
  // 四、填充数据
  // a、首行数据订单类型
  var row0 = sheet1.createRow(0);  //第一行
  var cell0Value_list = ["基础订单号","销售区域","销售类型","客户名称","OPI NO","物流工作组","贸易条款","起运港","目的港","订舱确认时间","船公司","船名船次","驳船船名船次","提单号","订舱号","预计开船时间","目的港免箱期","预计装箱时间","预计到港时间","预计开港日期","预计截港日期","备注","委托货代","明细行号","LotNo","CTR","Type","Power","Qty","托数","片源","发货省份","发货城市","发货详细地址","发货联系人","发货联系人电话","账套","终端客户","GPI"];
  var value_title_list = ["order_base_xid","region","channel","customer","opi_number","log_work_group","inco_term_gid","s_port","d_port","event_date","inspection_number","m_vsl_voy","s_vsl_voy","bl_no","booking_no","etd","destination_port_free_date","early_pickup_date","eta","epo","epc","booking_remark","servprov_gid","order_base_line_xid","lot_no","ctr","type","power","qty","pallets","pcs_source","province_code","city","description","attribute2","attribute3","ac_set","terminal_customer","gpi_no"];
  var cell0Value_count = 0;
  var cell0Style1 = createCellStyleFun(workbook,false,'pale_blue','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
  var cell0Style2 = createCellStyleFun(workbook,false,'tan','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
  cell0Value_list.forEach(function(cell0Value){
    var row0_cell = row0.createCell(cell0Value_count);  //第一行-列
    if(cell0Value_count>22){
      row0_cell.setCellStyle(cell0Style2);
    }else {
      row0_cell.setCellStyle(cell0Style1);
    }
    row0_cell.setCellValue(cell0Value);
    cell0Value_count++;
  })
  // b、数据行
  var rowNum = 1;
  var cellStyle = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220);
  for (var i = 0; i < data.length; i++) {
    // 创建数据行对象
    var rown = sheet1.createRow(rowNum);
    // 根据顺序设置style及填写数据
    for (var k = 0; k < value_title_list.length; k++) {
      var rown_cellk = rown.createCell(k);
      rown_cellk.setCellStyle(cellStyle);
      logmsg("=======value_title_list[k]========" + value_title_list[k])
      logmsg("==========data[i]=========" + data[i])
      logmsg("==========data[i].get(value_title_list[k])=======" + data[i].get(value_title_list[k]))
      var value = _isNullOrEmpty(data[i].get(value_title_list[k])) ? '' : data[i].get(value_title_list[k]).toString();
      logmsg("==========value=========" + value)
      rown_cellk.setCellValue(value);
    }
    rowNum++;
  }
  // 返回文件信息
  var outstream = new ByteArrayOutputStream();
  workbook.write(outstream);
  workbook.close();
  var file_return = common.hashMap();
  file_return.put("filename","123.xls");
  file_return.put("outstream",outstream);
  return file_return;
}
// 修改船期提醒邮件附件
common.shipping_schedule_email_attachment = function($,data,ob_gid_str){
  // 1、构造填入数据
  // 2、构造excel
  // 一、创建工作簿
  var workbook = new HSSFWorkbook();  //创建工作簿
  var sheet1 = workbook.createSheet('修改船期'); //创建sheet页
  sheet1.setColumnWidth(0, 18*256);  //列宽
  sheet1.setColumnWidth(1, 16*256);  //列宽
  sheet1.setColumnWidth(2, 16*256);  //列宽
  sheet1.setColumnWidth(3, 20*256);  //列宽-一个字符256列宽-一个汉字占两个字符
  sheet1.setColumnWidth(4, 20*256);  //列宽
  sheet1.setColumnWidth(5, 16*256);  //列宽
  sheet1.setColumnWidth(6, 16*256);  //列宽
  sheet1.setColumnWidth(7, 16*256);  //列宽
  sheet1.setColumnWidth(8, 16*256);  //列宽
  sheet1.setColumnWidth(9, 16*256);  //列宽
  sheet1.setColumnWidth(10, 16*256);  //列宽
  sheet1.setColumnWidth(11, 16*256);  //列宽
  sheet1.setColumnWidth(12, 16*256);  //列宽
  sheet1.setColumnWidth(13, 16*256);  //列宽
  sheet1.setColumnWidth(14, 16*256);  //列宽
  sheet1.setColumnWidth(15, 16*256);  //列宽
  sheet1.setColumnWidth(16, 16*256);  //列宽
  sheet1.setColumnWidth(17, 16*256);  //列宽
  sheet1.setColumnWidth(18, 16*256);  //列宽
  sheet1.setColumnWidth(19, 16*256);  //列宽
  sheet1.setColumnWidth(20, 16*256);  //列宽
  sheet1.setColumnWidth(21, 16*256);  //列宽
  sheet1.setColumnWidth(22, 16*256);  //列宽
  sheet1.setColumnWidth(23, 26*256);  //列宽
  sheet1.setColumnWidth(24, 16*256);  //列宽
  sheet1.setColumnWidth(25, 16*256);  //列宽
  sheet1.setColumnWidth(26, 16*256);  //列宽
  sheet1.setColumnWidth(27, 16*256);  //列宽
  sheet1.setColumnWidth(28, 16*256);  //列宽
  sheet1.setColumnWidth(29, 16*256);  //列宽
  sheet1.setColumnWidth(30, 12*256);  //列宽
  sheet1.setColumnWidth(31, 16*256);  //列宽
  sheet1.setColumnWidth(32, 16*256);  //列宽
  sheet1.setColumnWidth(33, 46*256);  //列宽
  sheet1.setColumnWidth(34, 16*256);  //列宽
  sheet1.setColumnWidth(35, 16*256);  //列宽
  sheet1.setColumnWidth(36, 16*256);  //列宽
  sheet1.setColumnWidth(37, 16*256);  //列宽
  sheet1.setColumnWidth(38, 16*256);  //列宽
  sheet1.setColumnWidth(39, 16*256);  //列宽
  sheet1.setColumnWidth(40, 16*256);  //列宽
  sheet1.setColumnWidth(41, 100*256);  //列宽
  sheet1.setColumnWidth(42, 16*256);  //列宽
  sheet1.setColumnWidth(43, 16*256);  //列宽

  // 二、创建合并单元格对象
  // 三、设置style
  // 四、填充数据
  // a、首行数据订单类型
  var row0 = sheet1.createRow(0);  //第一行
  var cell0Value_list = ["基础订单号","销售区域","销售类型","客户名称","OPI NO","物流工作组","贸易条款","起运港","目的港","订舱确认时间","船公司","船名船次","驳船船名船次","提单号","订舱号","预计开船时间","目的港免箱期","预计装箱时间","预计到港时间","预计开港日期","预计截港日期","备注","委托货代","明细行号","LotNo","CTR","Type","Power","Qty","托数","片源","发货省份","发货城市","发货详细地址","发货联系人","发货联系人电话","账套","终端客户","GPI","装箱人员","订舱人员","更新记录","要求ETD","要求ETA"];
  var value_title_list = ["order_base_xid","region","channel","customer","opi_number","log_work_group","inco_term_gid","s_port","d_port","event_date","inspection_number","m_vsl_voy","s_vsl_voy","bl_no","booking_no","etd","destination_port_free_date","early_pickup_date","eta","epo","epc","booking_remark","servprov_gid","order_base_line_xid","lot_no","ctr","type","power","qty","pallets","pcs_source","province_code","city","description","attribute2","attribute3","ac_set","terminal_customer","gpi_no","zx_user","dc_user","change_messages","require_etd","require_eta"];
  var cell0Value_count = 0;
  var cell0Style1 = createCellStyleFun(workbook,false,'pale_blue','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
  var cell0Style2 = createCellStyleFun(workbook,false,'tan','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
  cell0Value_list.forEach(function(cell0Value){
    var row0_cell = row0.createCell(cell0Value_count);  //第一行-列
    if(cell0Value_count>22){
      row0_cell.setCellStyle(cell0Style2);
    }else {
      row0_cell.setCellStyle(cell0Style1);
    }
    row0_cell.setCellValue(cell0Value);
    cell0Value_count++;
  })
  // b、数据行
  var rowNum = 1;
  var cellStyle = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220);
  for (var i = 0; i < data.length; i++) {
    // 创建数据行对象
    var rown = sheet1.createRow(rowNum);
    // 根据顺序设置style及填写数据
    for (var k = 0; k < value_title_list.length; k++) {
      var rown_cellk = rown.createCell(k);
      rown_cellk.setCellStyle(cellStyle);
      logmsg("=======value_title_list[k]========" + value_title_list[k])
      logmsg("==========data[i]=========" + data[i])
      logmsg("==========data[i].get(value_title_list[k])=======" + data[i].get(value_title_list[k]))
      var value = _isNullOrEmpty(data[i].get(value_title_list[k])) ? '' : data[i].get(value_title_list[k]).toString();
      logmsg("==========value=========" + value)
      rown_cellk.setCellValue(value);
    }
    rowNum++;
  }
  // 返回文件信息
  var outstream = new ByteArrayOutputStream();
  workbook.write(outstream);
  workbook.close();
  var file_return = common.hashMap();
  file_return.put("filename","123.xls");
  file_return.put("outstream",outstream);
  return file_return;
}

