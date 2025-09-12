function logmsg(msg) {
  common.getLogger("**********eu_data_email_task.js**********").info(msg);
}
var StringBuilder = Java.type("java.lang.StringBuilder");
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
var CellRangeAddressList = Java.type("org.apache.poi.ss.util.CellRangeAddressList");
var BorderStyle = Java.type("org.apache.poi.ss.usermodel.BorderStyle");
var HorizontalAlignment=Java.type("org.apache.poi.ss.usermodel.HorizontalAlignment");
var VerticalAlignment= Java.type("org.apache.poi.ss.usermodel.VerticalAlignment");
var FillPatternType=Java.type("org.apache.poi.ss.usermodel.FillPatternType");
var Font=Java.type("org.apache.poi.ss.usermodel.Font");
var IndexedColors=Java.type("org.apache.poi.ss.usermodel.IndexedColors");
var ByteArrayOutputStream=Java.type("java.io.ByteArrayOutputStream");
var Document = Java.type("logwire.web.service.document.Document");

//shipping detail list-发往EU的运单若BL_ETA和ETA均为空，则邮件提醒欧洲物流组
tasks.overseaBsForEuMonitorEta = function($, taskContext, args){
  var otmHost = common.get_preference($, "Phase5Host", "http://172.22.2.118:8080");
  logmsg("======otmHost=====" + otmHost);
  //1、查询数据
  var timeZone = new Date().getTimezoneOffset();//获取当前时区
  logmsg("=======timeZone====1===" + timeZone);
  // var selectSql = "select sysdate-1/3-("+ timeZone +"/60/24) as end_date, sysdate-1/3-60-("+ timeZone +"/60/24) as start_date, t.tsa_insert_date-("+ timeZone +"/60/24), t.shipping_advice_no, t.shipping_advice_refer_id, t.whether_subscribed, t.channel, t.sales_area, t.order_type, t.customer, t.terminal_customer, t.customer_inco_term, t.inco_term, t.pi_number, t.destination_port, t.order_base_no, t.quotation_form, t.carrier, t.shipowner, t.booking_no, t.bl_no, t.ctr, t.source_location_name, t.multimodal_transport, t.actual_pack_time-("+ timeZone +"/60/24), t.port_of_source_location_name, t.port_of_dest_location_name, t.f_vsl_voy, t.on_board_time, t.m_vsl_voy, t.shipment_no, t.f_etd-("+ timeZone +"/60/24), t.m_etd-("+ timeZone +"/60/24), t.m_eta-("+ timeZone +"/60/24), t.m_atd-("+ timeZone +"/60/24), t.m_ata-("+ timeZone +"/60/24), t.actual_clearance_time-("+ timeZone +"/60/24), t.estimated_pickup_time-("+ timeZone +"/60/24), t.estimated_return_box_time-("+ timeZone +"/60/24), t.lot_no, t.type, t.power, t.qty, t.pkgs, t.total_vol, t.container_no, t.seal_no, t.bl_eta-("+ timeZone +"/60/24), t.bl_port_of_destination, t.bl_ata-("+ timeZone +"/60/24) from shipment_full_process_report t where t.whether_subscribed = 'Y' and t.m_eta is null and (t.sales_area = 'EU' or t.area_sub_no = 'EU') and t.bl_eta is null and t.s_insert_date > sysdate-1/3-60";
  // if (otmHost.indexOf('otms.trinasolar')<0) {
  //   selectSql = "select sysdate-1/3-("+ timeZone +"/60/24) as end_date, sysdate-1/3-60-("+ timeZone +"/60/24) as start_date, t.tsa_insert_date-("+ timeZone +"/60/24), t.shipping_advice_no, t.shipping_advice_refer_id, t.whether_subscribed, t.channel, t.sales_area, t.order_type, t.customer, t.terminal_customer, t.customer_inco_term, t.inco_term, t.pi_number, t.destination_port, t.order_base_no, t.quotation_form, t.carrier, t.shipowner, t.booking_no, t.bl_no, t.ctr, t.source_location_name, t.multimodal_transport, t.actual_pack_time-("+ timeZone +"/60/24), t.port_of_source_location_name, t.port_of_dest_location_name, t.f_vsl_voy, t.on_board_time, t.m_vsl_voy, t.shipment_no, t.f_etd-("+ timeZone +"/60/24), t.m_etd-("+ timeZone +"/60/24), t.m_eta-("+ timeZone +"/60/24), t.m_atd-("+ timeZone +"/60/24), t.m_ata-("+ timeZone +"/60/24), t.actual_clearance_time-("+ timeZone +"/60/24), t.estimated_pickup_time-("+ timeZone +"/60/24), t.estimated_return_box_time-("+ timeZone +"/60/24), t.lot_no, t.type, t.power, t.qty, t.pkgs, t.total_vol, t.container_no, t.seal_no, t.bl_eta-("+ timeZone +"/60/24), t.bl_port_of_destination, t.bl_ata-("+ timeZone +"/60/24) from shipment_full_process_report t";
  // }


  var selectSql = "select to_char(sysdate, 'yyyy-mm-dd hh24:mi:ss') as end_date, to_char(sysdate-60, 'yyyy-mm-dd hh24:mi:ss') as start_date, to_char(t.tsa_insert_date+1/3, 'yyyy-mm-dd hh24:mi:ss') as tsa_insert_date, t.shipping_advice_no, t.shipping_advice_refer_id, t.whether_subscribed, t.channel, t.sales_area, t.order_type, t.customer, t.terminal_customer, t.customer_inco_term, t.inco_term, t.pi_number, t.destination_port, t.order_base_no, t.quotation_form, t.carrier, t.shipowner, t.booking_no, t.bl_no, t.ctr, t.source_location_name, t.multimodal_transport, to_char(t.actual_pack_time+1/3, 'yyyy-mm-dd hh24:mi:ss') as actual_pack_time, t.port_of_source_location_name, t.port_of_dest_location_name, t.f_vsl_voy, t.on_board_time, t.m_vsl_voy, t.shipment_no, to_char(t.f_etd+1/3, 'yyyy-mm-dd hh24:mi:ss') as f_etd, to_char(t.m_etd+1/3, 'yyyy-mm-dd hh24:mi:ss') as m_etd, to_char(t.m_eta+1/3, 'yyyy-mm-dd hh24:mi:ss') as m_eta, to_char(t.m_atd+1/3, 'yyyy-mm-dd hh24:mi:ss') as m_atd, to_char(t.m_ata+1/3, 'yyyy-mm-dd hh24:mi:ss') as m_ata, to_char(t.actual_clearance_time+1/3, 'yyyy-mm-dd hh24:mi:ss') as actual_clearance_time, to_char(t.estimated_pickup_time+1/3, 'yyyy-mm-dd hh24:mi:ss') as estimated_pickup_time, to_char(t.estimated_return_box_time+1/3, 'yyyy-mm-dd hh24:mi:ss') as estimated_return_box_time, t.lot_no, t.type, t.power, t.qty, t.pkgs, t.total_vol, t.container_no, t.seal_no, to_char(t.bl_eta+1/3, 'yyyy-mm-dd hh24:mi:ss') as bl_eta, t.bl_port_of_destination, to_char(t.bl_ata+1/3, 'yyyy-mm-dd hh24:mi:ss') as bl_ata from shipment_full_process_report t where t.whether_subscribed = 'Y' and t.m_eta is null and (t.sales_area = 'EU' or t.area_sub_no = 'EU') and t.bl_eta is null and t.s_insert_date > sysdate-1/3-60";
  if (otmHost.indexOf('otms.trinasolar')<0) {
    selectSql = "select to_char(sysdate, 'yyyy-mm-dd hh24:mi:ss') as end_date, to_char(sysdate-60, 'yyyy-mm-dd hh24:mi:ss') as start_date, to_char(t.tsa_insert_date+1/3, 'yyyy-mm-dd hh24:mi:ss') as tsa_insert_date, t.shipping_advice_no, t.shipping_advice_refer_id, t.whether_subscribed, t.channel, t.sales_area, t.order_type, t.customer, t.terminal_customer, t.customer_inco_term, t.inco_term, t.pi_number, t.destination_port, t.order_base_no, t.quotation_form, t.carrier, t.shipowner, t.booking_no, t.bl_no, t.ctr, t.source_location_name, t.multimodal_transport, to_char(t.actual_pack_time+1/3, 'yyyy-mm-dd hh24:mi:ss') as actual_pack_time, t.port_of_source_location_name, t.port_of_dest_location_name, t.f_vsl_voy, t.on_board_time, t.m_vsl_voy, t.shipment_no, to_char(t.f_etd+1/3, 'yyyy-mm-dd hh24:mi:ss') as f_etd, to_char(t.m_etd+1/3, 'yyyy-mm-dd hh24:mi:ss') as m_etd, to_char(t.m_eta+1/3, 'yyyy-mm-dd hh24:mi:ss') as m_eta, to_char(t.m_atd+1/3, 'yyyy-mm-dd hh24:mi:ss') as m_atd, to_char(t.m_ata+1/3, 'yyyy-mm-dd hh24:mi:ss') as m_ata, to_char(t.actual_clearance_time+1/3, 'yyyy-mm-dd hh24:mi:ss') as actual_clearance_time, to_char(t.estimated_pickup_time+1/3, 'yyyy-mm-dd hh24:mi:ss') as estimated_pickup_time, to_char(t.estimated_return_box_time+1/3, 'yyyy-mm-dd hh24:mi:ss') as estimated_return_box_time, t.lot_no, t.type, t.power, t.qty, t.pkgs, t.total_vol, t.container_no, t.seal_no, to_char(t.bl_eta+1/3, 'yyyy-mm-dd hh24:mi:ss') as bl_eta, t.bl_port_of_destination, to_char(t.bl_ata+1/3, 'yyyy-mm-dd hh24:mi:ss') as bl_ata from shipment_full_process_report t";
  }
  logmsg("======selectSql=====" + selectSql);
  var selectData = $.queryService.jdbcTemplate.queryForList(selectSql);
  logmsg("======selectData=====" + selectData);
  if (selectData.length > 0) {
    //2、查询邮箱
    //====查询所有邮箱组信息=======
    var workMap= common.hashMap();
    var emailGroup = $.queryService.select("eu_email_group").findAll();
    emailGroup.forEach(function(gp){
      var list = common.arrayList();
      if (workMap[gp.work_group]) {
        list = workMap[gp.work_group];
      }
      if (!common.isNullOrEmpty(gp.email)) {
        var gpEmailList = gp.email.toString().split(',')
        list.addAll(gpEmailList);
      }
       workMap.put(gp.work_group,list);
    })
    if(!common.isNullOrEmpty(workMap.get("LOGISTICS_TEAM"))) {
      var emailList = common.arrayList();
      var emailCopyList = common.arrayList();
      //欧洲物流组
      emailList.addAll(workMap.get("LOGISTICS_TEAM"));
      logmsg("====emailList==11==" + emailList);

      if (otmHost.indexOf('otms.trinasolar')<0) {
        emailList.clear()
        emailList.add("ian.gao@logwirecloud.com");//gaoyang测试账号
        emailCopyList.clear()
        emailCopyList.add("zhijian.wang@trinasolar.com");//gaoyang测试账号
      }
      logmsg("====emailList==22==" + emailList);

      //3、邮件标题+正文处理
      var endDate = selectData[0].end_date
      var startDate = selectData[0].start_date
      logmsg("====endDate====" + endDate);
      logmsg("====startDate====" + startDate);

      var title = '[Daily Reminder] EU shipments missing ETA/BL ETA in last 2 months';
      if (otmHost.indexOf('otms.trinasolar')<0) {
        title = '【测试】'+title;
      }
      var content="<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body>"
      content += "<h4 style='font-weight:normal'>Hello team,</h4>"
      content += "<a>his is the daily reminder for containers where </a><a style='font-weight:bolder'>Sales Region = EU</a><a> and both </a><a style='font-weight:bolder'>ETA at B/L Destination Port & B/L Destination Port are empty</a><a> within the last </a><a style='font-weight:bolder'>2 months.</a>"
      content += "<h4>Monitoring window: <a>["+ startDate +"] → ["+ endDate +"]</a></h4>"
      content += "<h4 style='font-weight:normal'>Please note that all times in the email and attachments are in (UTC+8).</h4>"
      content += "<h4>Please see the attached file for the detailed list of shipments with missing ETA and BL ETA.</h4>"
      content += "<h4>Action required):</h4>"
      content += "<h4><a style='font-weight:normal'>Update</a> ETA at B/L Destination Port <a style='font-weight:normal'>and/or</a> B/L Destination Port <a style='font-weight:normal'>in TMS.</a></h4>"
      content += "<a style='font-weight:bolder'>Support: </a><a>If confirmed as a system/interface issue, mark SYSTEM_ISSUE in remarks and @IT colleagues.</a>"
      content += "<h4 style='font-weight:normal'>Thanks,</h4>"
      content += "<h4 style='font-weight:normal'>TMS Logistics Automation Bot</h4>"
      content = content + "</table>"
      content = content + "</body></html>"

      //4、邮件附件
      var workbook = new HSSFWorkbook();//创建工作簿
      var file_return = common.getOverseaBsForEuMonitorEtaFile($, workbook, selectData);
      var file_list=common.arrayList()
      var document = new Document(file_return.filename,file_return.outstream.toByteArray(), "application/vnd.ms-excel");
      var code1 = $.documentService.save(document)
      var docs = common.arrayList();
      docs.add(code1)
      //邮件发送
      messageEmailService.send(title, content, emailList, emailCopyList, docs, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码

    }
  }
}
tasks.overseaBsForEuMonitorEta.transaction = true;//加入事务控制

common.getOverseaBsForEuMonitorEtaFile = function($, workbook, dataList){
  var sheet1 = workbook.createSheet("sheet1"); //sheet1
  sheet1.setColumnWidth(0, 12*256);//列宽---发货通知创建时间
  sheet1.setColumnWidth(1, 12*256);//列宽---发货通知单号
  sheet1.setColumnWidth(2, 12*256);//列宽---发货通知行号
  sheet1.setColumnWidth(3, 12*256);//列宽---是否订阅
  sheet1.setColumnWidth(4, 12*256);//列宽---销售类型
  sheet1.setColumnWidth(5, 12*256);//列宽---销售区域
  sheet1.setColumnWidth(6, 12*256);//列宽---订单类型
  sheet1.setColumnWidth(7, 12*256);//列宽---客户名称
  sheet1.setColumnWidth(8, 12*256);//列宽---终端客户
  sheet1.setColumnWidth(9, 12*256);//列宽---客户贸易条款
  sheet1.setColumnWidth(10, 12*256);//列宽---贸易条款
  sheet1.setColumnWidth(11, 12*256);//列宽---合同PI
  sheet1.setColumnWidth(12, 12*256);//列宽---目的港
  sheet1.setColumnWidth(13, 12*256);//列宽---基础订单ID
  sheet1.setColumnWidth(14, 12*256);//列宽---报价形式
  sheet1.setColumnWidth(15, 12*256);//列宽---承运商
  sheet1.setColumnWidth(16, 12*256);//列宽---船公司
  sheet1.setColumnWidth(17, 12*256);//列宽---托书号/订舱号
  sheet1.setColumnWidth(18, 12*256);//列宽---提单号
  sheet1.setColumnWidth(19, 12*256);//列宽---CTR"
  sheet1.setColumnWidth(20, 12*256);//列宽---货源地
  sheet1.setColumnWidth(21, 12*256);//列宽---MODE(多式联运)
  sheet1.setColumnWidth(22, 12*256);//列宽---实际装箱时间
  sheet1.setColumnWidth(23, 12*256);//列宽---起运港
  sheet1.setColumnWidth(24, 12*256);//列宽---目的港
  sheet1.setColumnWidth(25, 12*256);//列宽---驳船船名船次
  sheet1.setColumnWidth(26, 12*256);//列宽---On board 日期
  sheet1.setColumnWidth(27, 12*256);//列宽---船名船次
  sheet1.setColumnWidth(28, 12*256);//列宽---ShipmentId
  sheet1.setColumnWidth(29, 12*256);//列宽---F ETD
  sheet1.setColumnWidth(30, 12*256);//列宽---M ETD
  sheet1.setColumnWidth(31, 12*256);//列宽---M ETA
  sheet1.setColumnWidth(32, 12*256);//列宽---M ATD
  sheet1.setColumnWidth(33, 12*256);//列宽---M ATA
  sheet1.setColumnWidth(34, 12*256);//列宽---实际清关日期
  sheet1.setColumnWidth(35, 12*256);//列宽---实际提重箱日期
  sheet1.setColumnWidth(36, 12*256);//列宽---实际还箱日期
  sheet1.setColumnWidth(37, 12*256);//列宽---Batch
  sheet1.setColumnWidth(38, 12*256);//列宽---Product Type
  sheet1.setColumnWidth(39, 12*256);//列宽---Power per Piece
  sheet1.setColumnWidth(40, 12*256);//列宽---行片数
  sheet1.setColumnWidth(41, 12*256);//列宽---Pallets
  sheet1.setColumnWidth(42, 12*256);//列宽---行总功率
  sheet1.setColumnWidth(43, 12*256);//列宽---Container#
  sheet1.setColumnWidth(44, 12*256);//列宽---Seal#
  sheet1.setColumnWidth(45, 12*256);//列宽---ETA at B/L Destination Port
  sheet1.setColumnWidth(46, 12*256);//列宽---B/L Destination Port
  sheet1.setColumnWidth(47, 12*256);//列宽---Actual Arrival Date at B/L Destination Port#

  var cell0Style1 = common.createCellStyleCommonFun(workbook,true,'pale_blue','字体颜色',true,true,true,true,'Calibri',220); //蓝色背景-加粗
  var cell0Style2 = common.createCellStyleCommonFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'等线',220); //普通文本单元格
  var cell0Style3 = common.createCellStyleCommonFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'等线',220); //普通数字两位小数单元格
  var dataFormat = workbook.createDataFormat();
  cell0Style3.setDataFormat(dataFormat.getFormat("0.00"));

  var sheet1row0 = sheet1.createRow(0);  //第一行-标题行
  var sheet1cell0Value_list = ["Shipping Instruction Date", "Shipping Instruction No.", "Shipping Instruction Line No.", "Subscription status", "Sales Channel", "Sales Region", "TMS Order Type", "Customer", "End Customer", "End Customer Order Incoterm", "HQ Shipping Incoterm", "PI#", "SCP Port of Destination", "TMS Shipping Order No.", "Quote Mode", "Forwarder", "Carrier(Shipping Line)", "SO No./BKG No.", "B/L No.", "Task QTY per TMS Order", "Cargo Location(Warehouse)", "Inland Transportation Mode", "Warehouse Loading Date", "Port of Loading", "TMS Port of Destination", "Feeder VSL&VOY", "B/L Laden on Board Date", "Marine VSL&VOY", "ShipmentId", "Feeder ETD", "Marine VSL ETD", "Marine VSL ETA", "Marine VSL ATD", "Marine VSL ATA", "Actual Import Date", "Full Pick Up Date", "Empty Return Date", "Batch No.", "Product Type", "Power per Piece", "PCS per Line", "Pallets QTY per Line", "Watts Per Line", "Container#", "Seal#", "ETA at B/L Destination Port", "B/L Destination Port", "Actual Arrival Date at B/L Destination Port#"];
  var sheet1cell0Value_count = 0;
  sheet1cell0Value_list.forEach(function(cell0Value){
    var row0_cell = sheet1row0.createCell(sheet1cell0Value_count);  //第一行-列
    row0_cell.setCellStyle(cell0Style1);//蓝色背景-加粗
    row0_cell.setCellValue(cell0Value);
    sheet1cell0Value_count++;
  })

  //数据行
  var sheet1ValueTitleList = ["tsa_insert_date", "shipping_advice_no", "shipping_advice_refer_id", "whether_subscribed", "channel", "sales_area", "order_type", "customer", "terminal_customer", "customer_inco_term", "inco_term", "pi_number", "destination_port", "order_base_no", "quotation_form_label", "carrier", "shipowner", "booking_no", "bl_no", "ctr", "source_location_name", "multimodal_transport_label", "actual_pack_time", "port_of_source_location_name", "port_of_dest_location_name", "f_vsl_voy", "on_board_time", "m_vsl_voy", "shipment_no", "f_etd", "m_etd", "m_eta", "m_atd", "m_ata", "actual_clearance_time", "estimated_pickup_time", "estimated_return_box_time", "lot_no", "type", "power", "qty", "pkgs", "total_vol", "container_no", "seal_no", "bl_eta", "bl_port_of_destination", "bl_ata"];

  var sheet1RowNum = 1;
  for (var i = 0; i < dataList.length; i++) {
    // 创建数据行对象
    var rown = sheet1.createRow(sheet1RowNum);
    // 根据顺序设置style及填写数据
    for (var k = 0; k < sheet1ValueTitleList.length; k++) {
      var rown_cellk = rown.createCell(k);
      var value = common.isNullOrEmpty(dataList[i].get(sheet1ValueTitleList[k])) ? '' : dataList[i].get(sheet1ValueTitleList[k]).toString();

      //普通数字、文本分别设置单元格类型
      // logmsg("============[k]==========" + k);
      // logmsg("============sheet1ValueTitleList[k]==========" + sheet1ValueTitleList[k]);
      // logmsg("============value==========" + value);
      rown_cellk.setCellStyle(cell0Style2);
      if (k==22 || k==26 || k==29 || k==30 || k==31 || k==32 || k==33 || k==34 || k==35 || k==36 || k==45 || k==47) {
        rown_cellk.setCellValue(common.isNullOrEmpty(value)?value:common.getNewDayToDayStr(new Date(value)));
      }else {
        rown_cellk.setCellValue(value);
      }
    }
    sheet1RowNum++;
  }

  //冻结第一行
  sheet1.createFreezePane(0, 0);
  var outstream = new ByteArrayOutputStream();
  workbook.write(outstream);
  workbook.close();
  var file_return = common.hashMap();
  file_return.put("filename","shipping detail list.xls");
  file_return.put("outstream",outstream);
  return file_return;
}
