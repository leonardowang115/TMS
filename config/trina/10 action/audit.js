var OffsetDateTime = Java.type("java.time.OffsetDateTime");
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
  common.getLogger("audit.js").info(msg);
}
function shipapprovehis ($,shipment_gid_union,nowdate,user,remark,receive_user,email,current_status,current_stage){

  nextvalSql = "select SHIPMENT_HISTORY_SEQNO.NEXTVAL nextval from dual"
  nextvalList = $.getQueryService().getJdbcTemplate().queryForList(nextvalSql)
  var new_shipment_history_seqno = nextvalList.get(0).get("nextval")
  var new_shipment_approve_history = common.hashMap()


  if (current_status == 'SH_LOG_APPROVED'){
    new_shipment_approve_history.put('log_audit_user', user)
    new_shipment_approve_history.put('log_audit_date',nowdate)
  }

  if (current_status == 'SH_CUS_APPROVED'){
    new_shipment_approve_history.put('cus_audit_user', user)
    new_shipment_approve_history.put('cus_audit_date',nowdate)
  }

  if (current_status == 'SH_DOC_APPROVED'){
    new_shipment_approve_history.put('doc_audit_user', user)
    new_shipment_approve_history.put('doc_audit_date',nowdate)
  }

  if (current_status == 'SH_PUR_APPROVED'){
    new_shipment_approve_history.put('pur_audit_user', user)
    new_shipment_approve_history.put('pur_audit_date',nowdate)
  }

  if (current_status == 'SH_FIN1_APPROVED'){
    new_shipment_approve_history.put('fin1_audit_user', user)
    new_shipment_approve_history.put('fin1_audit_date',nowdate)
  }

//SH_SERV_APPROVED

  if (current_status == 'SH_FIN_APPROVED'){
    new_shipment_approve_history.put('fin_audit_user', user)
    new_shipment_approve_history.put('fin_audit_date',nowdate)
  }


  if (current_status == 'SH_SERV_APPROVED'){
    new_shipment_approve_history.put('serv_audit_user', user)
    new_shipment_approve_history.put('serv_audit_date',nowdate)
  }


  if (current_status == 'SH_LOG_REJECT'){
    new_shipment_approve_history.put('log_audit_user', user)
    new_shipment_approve_history.put('log_audit_date',nowdate)
  }

  if (current_status == 'SH_PUR_REJECT'){
    new_shipment_approve_history.put('pur_audit_user', user)
    new_shipment_approve_history.put('pur_audit_date',nowdate)
  }


  if (current_status == 'SH_FIN1_REJECT'){
    new_shipment_approve_history.put('fin1_audit_user', user)
    new_shipment_approve_history.put('fin1_audit_date',nowdate)
  }

  if (current_status == 'SH_REJECT'){
    new_shipment_approve_history.put('fin_audit_user', user)
    new_shipment_approve_history.put('fin_audit_date',nowdate)
  }


  if (current_status == 'SH_CUS_REJECT'){
    new_shipment_approve_history.put('cus_audit_user', user)
    new_shipment_approve_history.put('cus_audit_date',nowdate)
  }


  if (current_status == 'SH_DOC_REJECT'){
    new_shipment_approve_history.put('doc_audit_user', user)
    new_shipment_approve_history.put('doc_audit_date',nowdate)
  }

  new_shipment_approve_history.put('shipment_history_seqno',new_shipment_history_seqno)
  new_shipment_approve_history.put('shipment_gid_union', shipment_gid_union)
  new_shipment_approve_history.put('remark', remark)
  new_shipment_approve_history.put('insert_user', user)
  new_shipment_approve_history.put('insert_date', nowdate)
  new_shipment_approve_history.put('history_table_type', "shipment")
  new_shipment_approve_history.put('email_address', email)
  new_shipment_approve_history.put('receive_user', receive_user)
  new_shipment_approve_history.put('current_stage', current_stage)
  new_shipment_approve_history.put('current_status', current_status)
  $.queryService.insert("shipment_approve_history",new_shipment_approve_history)
  new_shipment_approve_history.put('history_table_type', "shipment_cost")
  $.queryService.insert("shipment_approve_history",new_shipment_approve_history)
}

function hwAutoApproved($,row,shipment_gid,aux,nowdate,user,remark,user_defined6_icon_gid_label) {
  //1、如果运单有费用为[国内查验费]，则不跳过关务审核，否则跳过
  var shipment_costQuery = $.queryService.select("shipment_costQuery").eq("shipment_gid",shipment_gid).findAll();
  var cus = true;
  var doc = true;
  for (var j = 0; j < shipment_costQuery.length; j++) {
    if (shipment_costQuery[j].accessorial_code_gid__accessorial_code_xid == '查验费' || shipment_costQuery[j].accessorial_code_gid__accessorial_code_xid == '国内查验费') {
      cus = false;
      break;
    }
  }
  if (cus) {
    //2、如果运输计划的费项含改单/电放时需要审核,否则自动通过
    for (var k = 0; k < shipment_costQuery.length; k++) {
      if (shipment_costQuery[k].accessorial_code_gid__accessorial_code_xid == '改单费' || shipment_costQuery[k].accessorial_code_gid__accessorial_code_xid == '电放费') {
        if (row.orr__attribute14 == null || row.orr__attribute14 == undefined || row.orr__attribute14 == '') {
          throw '收货人信息为空，请联系管理员处理';
        }
        if (row.orr__attribute14.toString().match("备货") != null || row.orr__attribute14.toString().match("TJP") != null || row.orr__attribute14.toString().match("TAU") != null || row.orr__attribute14.toString().match("TSW") != null || row.orr__attribute14.toString().match("TUS") != null || row.orr__attribute14.toString().match("TSA") != null || row.orr__attribute14.toString().match("TEDC") != null || row.orr__attribute14.toString().match("TVN") != null || row.orr__attribute14.toString().match("TTL") != null || row.orr__attribute14.toString().match("TIGER") != null || row.orr__attribute14.toString().match("泰国") != null || row.orr__attribute14.toString().match("越南") != null) {
          // 收货人含这是个字符串的，进入关务审核中，其他的为单证审核
          cus = false;
        }else {
          // 若有改单费/电放费进入单证审核，则判断pi号第一段是否为:TAU/TJP/TMX,是则自动跳过，否则需要审核
          var pi_check = row.attribute2.toString().split("-")[0];
          logmsg("=========attribute2=========" + row.attribute2)
          logmsg("=========shipment_gid=========" + shipment_gid)
          logmsg("=========pi_check=========" + pi_check)
          if (pi_check != "TAU" && pi_check != "TJP" && pi_check != "TMX") {
            doc = false;
          }
        }
        break;
      }
    }
    if (!cus) {
      //海外物流通过--处理人关务
      if (user_defined6_icon_gid_label == "物流") {
        $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
            .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
            .set("user_defined6_icon_gid", "TRINA.CUS_AUDIT").set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).update()
        $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
            .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
            .set("user_defined6_icon_gid", "TRINA.CUS_AUDIT")
            .set("attribute18", row.attribute18).set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).update()
        return '关务'
      }else if (user_defined6_icon_gid_label == "承运商") {
        $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
            .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
            .set("user_defined6_icon_gid", "TRINA.CUS_AUDIT").set("remark",remark).set("log_audit_user","TIRNA.ADMIN").set("log_audit_date",nowdate).update()
        $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
            .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
            .set("user_defined6_icon_gid", "TRINA.CUS_AUDIT")
            .set("attribute18", row.attribute18).set("remark",remark).set("log_audit_user","TIRNA.ADMIN").set("log_audit_date",nowdate).update()
        return '关务'
      }
    }else {
      if (doc) {
        //单证通过、处理人-一级财务
        if (user_defined6_icon_gid_label == "物流") {
          $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
              .set("user_defined4_icon_gid", "TRINA.SH_DOC_APPROVED")
              .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT").set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).set("cus_audit_user","TRINA.ADMIN").set("cus_audit_date",nowdate).set("doc_audit_user","TRINA.ADMIN").set("doc_audit_date",nowdate).update()
          $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
              .set("user_defined4_icon_gid", "TRINA.SH_DOC_APPROVED")
              .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT")
              .set("attribute18",row.attribute18).set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).set("cus_audit_user","TRINA.ADMIN").set("cus_audit_date",nowdate).set("doc_audit_user","TRINA.ADMIN").set("doc_audit_date",nowdate).update()
          return '一级财务'
        }else if (user_defined6_icon_gid_label == "承运商") {
          $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
              .set("user_defined4_icon_gid", "TRINA.SH_DOC_APPROVED")
              .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT").set("remark",remark).set("log_audit_user","TRINA.ADMIN").set("log_audit_date",nowdate).set("cus_audit_user","TRINA.ADMIN").set("cus_audit_date",nowdate).set("doc_audit_user","TRINA.ADMIN").set("doc_audit_date",nowdate).update()
          $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
              .set("user_defined4_icon_gid", "TRINA.SH_DOC_APPROVED")
              .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT")
              .set("attribute18", row.attribute18)
              .set("remark",remark).set("log_audit_user","TRINA.ADMIN").set("log_audit_date",nowdate).set("cus_audit_user","TRINA.ADMIN").set("cus_audit_date",nowdate).set("doc_audit_user","TRINA.ADMIN").set("doc_audit_date",nowdate).update()
          return '一级财务'
        }
      }else {
        //仅关务通过-处理人单证
        if (user_defined6_icon_gid_label == "物流") {
          $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
              .set("user_defined4_icon_gid", "TRINA.SH_CUS_APPROVED")
              .set("user_defined6_icon_gid", "TRINA.DOC_AUDIT").set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).set("cus_audit_user","TRINA.ADMIN").set("cus_audit_date",nowdate).update()
          $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
              .set("user_defined4_icon_gid", "TRINA.SH_CUS_APPROVED")
              .set("user_defined6_icon_gid", "TRINA.DOC_AUDIT")
              .set("attribute18", row.attribute18)
              .set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).set("cus_audit_user","TRINA.ADMIN").set("cus_audit_date",nowdate).update()
          return '单证'
        }else if (user_defined6_icon_gid_label == "承运商") {
          $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
              .set("user_defined4_icon_gid", "TRINA.SH_CUS_APPROVED")
              .set("user_defined6_icon_gid", "TRINA.DOC_AUDIT").set("remark",remark).set("log_audit_user","TRINA.ADMIN").set("log_audit_date",nowdate).set("cus_audit_user","TRINA.ADMIN").set("cus_audit_date",nowdate).update()
          $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
              .set("user_defined4_icon_gid", "TRINA.SH_CUS_APPROVED")
              .set("user_defined6_icon_gid", "TRINA.DOC_AUDIT")
              .set("attribute18", row.attribute18)
              .set("remark",remark).set("log_audit_user","TRINA.ADMIN").set("log_audit_date",nowdate).set("cus_audit_user","TRINA.ADMIN").set("cus_audit_date",nowdate).update()
          return '单证'
        }
      }
    }
  }else {
    //海外物流通过--处理人关务
    if (user_defined6_icon_gid_label == "物流") {
      $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.CUS_AUDIT").set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).update()
      $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.CUS_AUDIT")
          .set("attribute18", row.attribute18).set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).update()
      return '关务'
    }else if (user_defined6_icon_gid_label == "承运商") {
      $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.CUS_AUDIT").set("remark",remark).set("log_audit_user","TRINA.ADMIN").set("log_audit_date",nowdate).update()
      $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.CUS_AUDIT")
          .set("attribute18", row.attribute18).set("remark",remark).set("log_audit_user","TRINA.ADMIN").set("log_audit_date",nowdate).update()
      return '关务'
    }
  }
}
//承运商审批
actions.ser_audit = function($,namespace,request,response){
  var queryName = namespace;
  var actionData = request.body;
  var rows = actionData.selectedRows;
  var aux = actionData.aux;
  var user = $.userName;
  var flag = aux.flag;
  var gid_union_cus = '';  //add 20210827 插入审批历史记录 by zm gid_union_cus -> gid_union_log
  var gid_union_doc = '';
  var gid_union_fin1 = '';
  var gid_union_log = '';
  logmsg("=========aux=========" + aux);
  var user = $.userName;
  var nowdate = $.now();
  var maillist = common.arrayList();
  var check_map1 = common.hashMap();	//预算号新逻辑查询map(结算公司+成本中心)
  var check_map2 = common.hashMap();	//预算号原逻辑查询map(结算公司+S0505/组件料件)
  for(var i =0 ;i<rows.length;i++){
    var shipment_gid  = rows[i].shipment_gid
    // 如果没有附加费用，且user_defined3_icon_gid 不为标记，则物流不审核
    // 2021-04-22 gaoyang 国内承运商确认不再跳过物流审核 海外仍跳过
    var shipment_defined3 = $.queryService.select("shipment").eq("shipment_gid",shipment_gid).findAll()
    var user_defined3_icon_gid = shipment_defined3[0].user_defined3_icon_gid
    var cost_type_n = $.queryService.select("shipment_cost").eq("shipment_gid", shipment_gid).eq("cost_type","A").findAll()
    logmsg("--------ddd-----"+cost_type_n.size())
    logmsg("--------user_defined3_icon_gid-----"+user_defined3_icon_gid)
    // if(cost_type_n.size()==0 && user_defined3_icon_gid =='TRINA.BS_NORMAL'){
    //   $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
    //   .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED").update()
    //   $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
    //   .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED").update()
    // }
    // else {
    //   $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
    //   .set("user_defined4_icon_gid", "TRINA.SH_SERV_APPROVED").update()
    //   $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
    //   .set("user_defined4_icon_gid", "TRINA.SH_SERV_APPROVED").update()
    // }

    // 2023-06-16 物流审批通过时，更新预算号
    logmsg("--------rows[i].attribute18-----"+rows[i].attribute18)
    if (_isNullOrEmpty(rows[i].attribute18)) {
      var return_map = common.getBudgetId($,rows[i].attribute3,rows[i].attribute4,rows[i].parcel_zone,check_map1,check_map2)
      check_map1 = return_map.check_map1;
      check_map2 = return_map.check_map2;
      rows[i].attribute18 = return_map.budget_id;
    }

    if (flag == "国内") {
      //2021-04-27 GAOYANG 国内新增校验是否有POD图片，无则承运商不能审核
      if (rows[i].ship_pod_count <= 0 && rows[i].user_defined1_icon_gid != 'TRINA.BS_CANCEL') {
        throw "运单：【" + rows[i].shipment_gid + "】尚未上传POD图片，不能审核！";
      }
      // 2021-06-28 颜琳要求，国内承运商通过，仍需自动通过物流
      if(cost_type_n.size()==0 && user_defined3_icon_gid =='TRINA.BS_NORMAL'){
        $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
            .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
            .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT")
            .set("log_audit_user","TRINA.ADMIN").set("log_audit_date",nowdate).update()
        $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
            .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
            .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT")
            .set("attribute18", rows[i].attribute18)
            .set("log_audit_user","TRINA.ADMIN").set("log_audit_date",nowdate).update()
        //add 20210827 插入审批历史记录 by zm
        if (i == 0){
          gid_union_fin1 = rows[i].shipment_gid
        }else { gid_union_fin1  = gid_union_fin1 + ',' + rows[i].shipment_gid}

      }else {
        //2021-04-22 gaoyang 国内承运商确认不再跳过物流审核，更新下一个处理人字段
        $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
            .set("user_defined4_icon_gid", "TRINA.SH_SERV_APPROVED")
            .set("user_defined6_icon_gid", "TRINA.LOG_AUDIT").update()
        $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
            .set("user_defined4_icon_gid", "TRINA.SH_SERV_APPROVED")
            .set("attribute18", rows[i].attribute18)
            .set("user_defined6_icon_gid", "TRINA.LOG_AUDIT").update()
        // 2021-06-28 颜琳要求，国内承运商通过，不再发送邮件
        // maillist.add(rows[i])
        if (i == 0){
          gid_union_log = rows[i].shipment_gid
        }else { gid_union_log  = gid_union_log + ',' + rows[i].shipment_gid}
      }
    }else {
      //2021-04-22 gaoyang 海外承运商确认，跳过物流审核，更新下一个处理人字段，并将物流审核人和审核时间同步承运商确认信息
      var remark = shipment_defined3[0].remark;
      if(cost_type_n.size()==0 && user_defined3_icon_gid =='TRINA.BS_NORMAL'){
        aux.put("attribute3",shipment_defined3[0].attribute3);
        // hwAutoApproved($,rows[i],shipment_gid,aux,nowdate,user,remark,"承运商");
        var appr_return = hwAutoApproved($,rows[i],shipment_gid,aux,nowdate,user,remark,"承运商");
        if  (appr_return == '关务'){
          if (i == 0){
            gid_union_cus = rows[i].shipment_gid
          }else {
            gid_union_cus  = gid_union_cus + ',' + rows[i].shipment_gid
          }
        } else if(appr_return == '单证'){
          if (i == 0){
            gid_union_doc = rows[i].shipment_gid
          }else {
            gid_union_doc  = gid_union_doc + ',' + rows[i].shipment_gid
          }
        }else if (appr_return == '一级财务') {
          if (i == 0){
            gid_union_fin1 = rows[i].shipment_gid
          }else {
            gid_union_fin1  = gid_union_fin1 + ',' + rows[i].shipment_gid
          }
        }
      }else {
        // 如果没有附加费用，且user_defined3_icon_gid 不为标记，则物流不审核,否则不跳过
        $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
            .set("user_defined4_icon_gid", "TRINA.SH_SERV_APPROVED")
            .set("user_defined6_icon_gid", "TRINA.LOG_AUDIT").update()
        $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
            .set("user_defined4_icon_gid", "TRINA.SH_SERV_APPROVED")
            .set("attribute18", rows[i].attribute18)
            .set("user_defined6_icon_gid", "TRINA.LOG_AUDIT").update()
        // var maillist = common.arrayList();
        maillist.add(rows[i])
        // serApprovedSendMailToLog($,maillist)
        if (i == 0){
          gid_union_log = rows[i].shipment_gid
        }else {
          gid_union_log  = gid_union_log + ',' + rows[i].shipment_gid
        }
      }
    }
  }
  serApprovedSendMailToLog($,maillist)
  //add 20210827 插入审批历史记录 by zm
  if (gid_union_log != '') {
    shipapprovehis($,gid_union_log,nowdate,user,remark,"物流",'',"SH_SERV_APPROVED","TRINA.LOG_AUDIT");

  }
  if (gid_union_fin1 != '') {
    shipapprovehis($,gid_union_fin1,nowdate,user,remark,"一级财务",'',"SH_LOG_APPROVED","TRINA.FIN1_AUDIT");
  }
  if (gid_union_cus != '') {
    shipapprovehis($,gid_union_cus,nowdate,user,remark,"关务",'',"SH_LOG_APPROVED","TRINA.cus_AUDIT");
  }
  if (gid_union_doc != '') {
    shipapprovehis($,gid_union_doc,nowdate,user,remark,"单证",'',"SH_LOG_APPROVED","TRINA.doc_AUDIT");
  }
}
//物流审批
actions.log_audit = function($,namespace,request,response){
  var queryName = namespace;
  var flag = '';
  var check_map1 = common.hashMap();	//预算号新逻辑查询map(结算公司+成本中心)
  var check_map2 = common.hashMap();	//预算号原逻辑查询map(结算公司+S0505/组件料件)
  if (queryName == 'shipment_with_costCn_hwQuery' || queryName == 'shipment_with_costCn_hw_log' || queryName == 'shipment_costHwQuery_op' || queryName == 'shipment_with_cost_hwViewQuery') {
    flag = '海外'
  }else if (queryName == 'shipment_with_costCnQuery' || queryName == 'shipment_with_costCnQuery_log' || queryName == 'shipment_costCnQuery_op' || queryName == 'shipment_with_cost_cnViewQuery') {
    flag = '国内'
  }
  var actionData = request.body;
  var aux = actionData.aux;
  logmsg("===========aux=========" + aux)
  var status = aux.status
  var cus_audit_user_before = aux.cus_audit_user_before
  var doc_audit_user_before = aux.doc_audit_user_before
  var cus_audit_list = common.arrayList();
  var doc_audit_list = common.arrayList();
  var gid_union_cus = ''; //add 20210827 插入审批历史记录 by zm gid_union_cus -> gid_reject_log
  var gid_union_doc = '';
  var gid_union_fin1 = '';
  var gid_reject_log = '';
  if (!status) {
    throw '请选择Confirm'
  }
  var rows =actionData.selectedRows;
  var user = $.userName;
  var sql  = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
  logmsg("============sql++++++"+sql)
  var user_num = $.jdbcTemplate.queryForList(sql);
  // var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
  if(user_num.size()>0){
    var user1  = user_num[0].label
  }
  else{
    var user1 = user
  }
  var nowdate = $.now();
  for(var i=0;i<rows.length;i++){
    var remark = aux.Remark
    var shipment_gid  = rows[i].shipment_gid
    //新增校验
    if (flag == '海外' && status == 1) {
      // var shipment_costQuery = $.queryService.select("shipment_costQuery").eq("shipment_gid",shipment_gid).findAll();
      //1、如果有查验费/国内查验费则关务处理人不能为空
      // for (var j = 0; j < shipment_costQuery.length; j++) {
      // if (shipment_costQuery[j].accessorial_code_gid__accessorial_code_xid == '查验费' || shipment_costQuery[j].accessorial_code_gid__accessorial_code_xid == '国内查验费') {
      if (rows[i].cus_check == 'cus' || aux.cus_check == 'cus') {
        if (!cus_audit_user_before) {
          throw '关务处理人不能为空'
        }
      }
      // }
      //2、如果有电放费/改单费则单证处理人不能为空
      // for (var k = 0; k < shipment_costQuery.length; k++) {
      //   if (shipment_costQuery[k].accessorial_code_gid__accessorial_code_xid == '改单费' || shipment_costQuery[k].accessorial_code_gid__accessorial_code_xid == '电放费') {
      //     if (!doc_audit_user_before) {
      //       throw '费用中包含改单费或电放费时，单证处理人不能为空'
      //     }
      //   }
      // }
    }
    // var shipment_remark = $.queryService.select("shipment").eq("shipment_gid", shipment_gid).findAll()
    if(remark != null && remark != ""){
      if(rows[i].remark != null && rows[i].remark != ""){
        remark = rows[i].remark+'\n'+user1+":"+remark
      }else {
        remark = user1+":"+remark
      }
    }else {
      if(rows[i].remark != null && rows[i].remark != ""){
        remark = rows[i].remark
      }
    }
    if(status == 1){
      // 2023-06-14 物流审批通过时，更新预算号
      if (_isNullOrEmpty(rows[i].attribute18)) {
        var return_map = common.getBudgetId($,rows[i].attribute3,rows[i].attribute4,rows[i].parcel_zone,check_map1,check_map2)
        check_map1 = return_map.check_map1;
        check_map2 = return_map.check_map2;
        rows[i].attribute18 = return_map.budget_id;
      }
      //2021-04-26 gaoyang 海外物流审核新增关务审核和单证审核
      if (flag == '海外') {
        aux.put("attribute3",rows[i].attribute3);
        var appr_return = hwAutoApproved($,rows[i],shipment_gid,aux,nowdate,user,remark,"物流");
        logmsg("=======log====appr_return=====" + appr_return)
        if (appr_return == '单证') {
          doc_audit_list.add(rows[i])
          //add 20210827 插入审批历史记录 by zm
          if (i == 0){
            gid_union_doc = rows[i].shipment_gid
          }else {
            gid_union_doc  = gid_union_doc + ',' + rows[i].shipment_gid
          }
        }else if (appr_return == '关务') {
          if (rows[i].cus_check == 'cus' || aux.cus_check == 'cus') {
            cus_audit_list.add(rows[i])
            //add 20210827 插入审批历史记录 by zm
            if (i == 0){
              gid_union_cus = rows[i].shipment_gid
            }else {
              gid_union_cus  = gid_union_cus + ',' + rows[i].shipment_gid
            }
          }
        }
      }else {
        //国内
        //2021-04-22 gaoyang 物流审核确认，更新下一个处理人字段--一级财务
        $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
            .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
            .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT")
            .set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).update()
        $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
            .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
            .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT")
            .set("attribute18", rows[i].attribute18)
            .set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).update()
        if (i == 0){
          gid_union_fin1 = rows[i].shipment_gid
        }else {
          gid_union_fin1  = gid_union_fin1 + ',' + rows[i].shipment_gid
        }
      }
    }else{
      //2021-04-22 gaoyang 物流审核驳回，更新下一个处理人字段 备注不能为空
      if (aux.Remark == null || aux.Remark == '' || aux.Remark == undefined) {
        throw '驳回时，请填写备注'
      }
      $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_LOG_REJECT")
          .set("user_defined6_icon_gid", "TRINA.SER_AUDIT").set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).update()
      $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_LOG_REJECT")
          .set("user_defined6_icon_gid", "TRINA.SER_AUDIT").set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).update()
      if (i == 0){
        gid_reject_log = rows[i].shipment_gid
      }else {
        gid_reject_log  = gid_reject_log + ',' + rows[i].shipment_gid
      }
    }
  }
  //add 20210827 插入审批历史记录 by zm
  if (gid_union_cus != '') {
    shipapprovehis($,gid_union_cus,nowdate,user,remark,cus_audit_user_before,'',"SH_LOG_APPROVED","TRINA.CUS_AUDIT");
  }

  if (gid_union_doc != '') {
    shipapprovehis($,gid_union_doc,nowdate,user,remark,doc_audit_user_before,'',"SH_LOG_APPROVED","TRINA.DOC_AUDIT");
  }

  if (gid_union_fin1 != '') {
    shipapprovehis($,gid_union_fin1,nowdate,user,remark,"一级财务",'',"SH_LOG_APPROVED","TRINA.FIN1_AUDIT");
  }



  if (gid_reject_log != '') {
    shipapprovehis($,gid_reject_log,nowdate,user,remark,"承运商",'',"SH_LOG_REJECT","TRINA.SER_AUDIT");
  }
  var msg = ''
  if (status != 1 || status == 0) {
    //2021-05-08 gaoyang 物流驳回时发送邮件通知承运商
    msg = rejectSendEmail($,rows,"TRINA.SER_AUDIT","物流");
  }
  //2021-6-22 给关务和单证发送邮件
  var msg1 = '';
  if (doc_audit_list.size() > 0) {
    //单证有固定邮箱群组
    logApprovedSendMailTocus($,doc_audit_list,doc_audit_user_before,'单证')
  }
  if (cus_audit_list.size() > 0) {
    logApprovedSendMailTocus($,cus_audit_list,cus_audit_user_before,'关务')
  }
  if (msg != '') {
    response.message = "账号：[" + msg + "]未维护邮箱信息，无法发送驳回提醒邮件"
  }else {
    response.message = "操作成功"
  }
}
//补差物流审批
actions.log_audit_c = function($,namespace,request,respones){
  var queryName = namespace;
  var actionData = request.body;
  var aux = actionData.aux;
  var status = aux.status
  if (!status) {
    throw '请选择Confirm'
  }
  var rows =actionData.selectedRows;
  var user = $.userName;
  var sql  = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
  logmsg("============sql++++++"+sql)
  var user_num = $.jdbcTemplate.queryForList(sql);
  // var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
  if(user_num.size()>0){
    var user1  = user_num[0].label
  }
  else{
    var user1  =user
  }
  var nowdate = $.now();
  for(var i=0;i<rows.length;i++){
    var remark = aux.Remark
    var shipment_cost_seqno  = rows[i].shipment_cost_seqno
    // var shipment_remark = $.queryService.select("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno).findAll()
    if(remark != null && remark != ""){
      if(rows[i].remark != null && rows[i].remark != ""){
        remark = rows[i].remark+'\n'+user1+":"+remark
      }else {
        remark = user1+":"+remark
      }
    }else {
      if(rows[i].remark != null && rows[i].remark != ""){
        remark = rows[i].remark
      }
    }
    if(status == 1){
      // 2021-07-27 新增关务/单证环节
      var cus = true;
      var doc = true;
      if (rows[i].accessorial_code_gid__accessorial_code_xid == '查验费' || rows[i].accessorial_code_gid__accessorial_code_xid == '国内查验费') {
        cus = false;
        //关务审核
      }
      if (cus) {
        if (rows[i].accessorial_code_gid__accessorial_code_xid == '改单费' || rows[i].accessorial_code_gid__accessorial_code_xid == '电放费') {
          if (rows[i].orr__attribute14 == null || rows[i].orr__attribute14 == undefined || rows[i].orr__attribute14 == '') {
            throw '收货人信息为空，请联系管理员处理';
          }
          if (rows[i].orr__attribute14.toString().match("备货") != null && rows[i].orr__attribute14.toString().match("TJP") != null && rows[i].orr__attribute14.toString().match("TAU") != null && rows[i].orr__attribute14.toString().match("TSW") != null && rows[i].orr__attribute14.toString().match("TUS") != null && rows[i].orr__attribute14.toString().match("TSA") != null && rows[i].orr__attribute14.toString().match("TEDC") != null && rows[i].orr__attribute14.toString().match("TVN") != null && rows[i].orr__attribute14.toString().match("TTL") != null && rows[i].orr__attribute14.toString().match("TIGER") != null && rows[i].orr__attribute14.toString().match("泰国") != null && rows[i].orr__attribute14.toString().match("越南") != null) {
            cus = false;
          }else {
            // 收货人不含这十个字符串的，则进入单证
            // 若有改单费/电放费进入单证审核，则判断pi号第一段是否为:TAU/TJP/TMX,是则自动跳过，否则需要审核
            var pi_check = rows[i].shipment_gid__attribute2.toString().split("-")[0];
            logmsg("=========shipment_gid__attribute2=========" + rows[i].shipment_gid__attribute2)
            // logmsg("=========shipment_gid=========" + shipment_gid)
            logmsg("=========pi_check=========" + pi_check)
            if (pi_check != "TAU" && pi_check != "TJP" && pi_check != "TMX") {
              doc = false;
            }
          }
        }
        if (!cus) {
          //cus == false 关务审核
          $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno).set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED").set("user_defined6_icon_gid", "TRINA.CUS_AUDIT").set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).update()
        }else {
          if (doc) {
            // 跳过单证
            $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno).set("user_defined4_icon_gid", "TRINA.SH_DOC_APPROVED").set("user_defined6_icon_gid", "TRINA.PUR_AUDIT").set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).set("cus_audit_user","TRINA.ADMIN").set("cus_audit_date",nowdate).set("doc_audit_user","TRINA.ADMIN").set("doc_audit_date",nowdate).update()
          }else {
            //进入单证
            $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno).set("user_defined4_icon_gid", "TRINA.SH_CUS_APPROVED").set("user_defined6_icon_gid", "TRINA.DOC_AUDIT").set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).set("cus_audit_user","TRINA.ADMIN").set("cus_audit_date",nowdate).update()
          }
        }
      }else {
        //cus == false 关务审核
        $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno).set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED").set("user_defined6_icon_gid", "TRINA.CUS_AUDIT").set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).update()
      }
      // $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno).set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED").set("user_defined6_icon_gid", "TRINA.PUR_AUDIT").set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).update()
    }else{
      $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno).set("user_defined4_icon_gid", "TRINA.SH_LOG_REJECT").set("user_defined6_icon_gid", "TRINA.SER_AUDIT").set("remark",remark).set("log_audit_user",user).set("log_audit_date",nowdate).update()
    }
  }
}
//采购审批
actions.pur_audit = function($,namespace,request,response){
  // logmsg("-------------------------wmstms_action start");
  var queryName = namespace;
  var actionData = request.body;
  var aux = actionData.aux;
  logmsg("============aux============"+aux)
  var status = aux.status
  if (!status) {
    throw '请选择Confirm'
  }
  var rows =actionData.selectedRows;
  var user = $.userName;
  var sql  = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
  logmsg("============sql++++++"+sql)
  var user_num = $.jdbcTemplate.queryForList(sql);
  var gid_union_fin = '';//add 20210827 插入审批历史记录 by zm
  var gid_reject_pur = '';
  // var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
  if(user_num.size()>0){
    var user1  = user_num[0].label
  }else {
    var user1 = user
  }
  var nowdate = $.now();
  for(var i=0;i<rows.length;i++){
    var remark = aux.Remark
    var shipment_gid  = rows[i].shipment_gid
    // var shipment_remark = $.queryService.select("shipment").eq("shipment_gid", shipment_gid).findAll()
    if(remark != null && remark != ""){
      if(rows[i].remark != null && rows[i].remark != ""){
        remark = rows[i].remark+'\n'+user1+":"+remark
      }else {
        remark = user1+":"+remark
      }
    }else {
      if(rows[i].remark != null && rows[i].remark != ""){
        remark = rows[i].remark
      }
    }
    if(status == 1){
      // 2023-06-15 gaoyang 物流计划审批时校验成本中心是否为N，是则报错，提示同财务线下沟通
      if (rows[i].attribute4 == 'N') {
        throw '运单['+ rows[i].shipment_xid +']的成本中心为N，不能审批通过，请同财务线下沟通'
      }
      if(rows[i].hainan_attribute1 == 'TIT(HN)' || rows[i].hainan_attribute1 == 'TIL(HN)' ){
        $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
            .set("user_defined4_icon_gid", "TRINA.SH_PUR_APPROVED").set("user_defined6_icon_gid", "TRINA.HN_OPERATIONS_AUDIT").set("remark",remark).set("pur_audit_user",user).set("pur_audit_date",nowdate).update()
        $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
            .set("user_defined4_icon_gid", "TRINA.SH_PUR_APPROVED").set("user_defined6_icon_gid", "TRINA.HN_OPERATIONS_AUDIT").set("remark",remark).set("pur_audit_user",user).set("pur_audit_date",nowdate).update()
      }else{
        //2021-04-22 gaoyang 采购确认，更新下一个处理人字段
        $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
            .set("user_defined4_icon_gid", "TRINA.SH_PUR_APPROVED").set("user_defined6_icon_gid", "TRINA.FIN_AUDIT").set("remark",remark).set("pur_audit_user",user).set("pur_audit_date",nowdate).update()
        $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
            .set("user_defined4_icon_gid", "TRINA.SH_PUR_APPROVED").set("user_defined6_icon_gid", "TRINA.FIN_AUDIT").set("remark",remark).set("pur_audit_user",user).set("pur_audit_date",nowdate).update()
        //add 20210827 插入审批历史记录 by zm
      }

      if (i == 0){
        gid_union_fin = rows[i].shipment_gid
      }else {
        gid_union_fin  = gid_union_fin + ',' + rows[i].shipment_gid
      }

    }else{
      //2021-04-22 gaoyang 采购驳回，更新下一个处理人字段 备注不能为空
      if (aux.Remark == null || aux.Remark == '' || aux.Remark == undefined) {
        throw '驳回时，请填写备注'
      }
      if (aux.reject == null || aux.reject == '' || aux.reject == undefined) {
        throw '驳回时，请选择驳回对象'
      }
      $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_PUR_REJECT").set("user_defined6_icon_gid", aux.reject).set("remark",remark).set("pur_audit_user",user).set("pur_audit_date",nowdate).update()
      $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_PUR_REJECT").set("user_defined6_icon_gid", aux.reject).set("remark",remark).set("pur_audit_user",user).set("pur_audit_date",nowdate).update()
      //add 20210827 插入审批历史记录 by zm
      if (i == 0){
        gid_reject_pur = rows[i].shipment_gid
      }else {
        gid_reject_pur  = gid_reject_pur + ',' + rows[i].shipment_gid
      }

      //22-05-31 gaoyang 国内二级财务驳回时，如果有海南天合标志，则清空记录，并且回调已用额度
      if (queryName == 'shipment_with_costCnQuery' || queryName == 'shipment_with_costCnQuery_log' || queryName == 'shipment_costCnQuery_op' || queryName == 'shipment_with_cost_cnViewQuery'){
        //是国内
        if (rows[i].hainan_attribute_number3 != null && rows[i].hainan_attribute_number3 != undefined && rows[i].hainan_attribute_number3 != '') {
          //有海南天合标记
          $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid).set("hainan_attribute1",null).set("hainan_attribute2",null).set("hainan_attribute3",null).set("hainan_attribute_number1",null).set("hainan_attribute_number2",null).set("hainan_attribute_number3",null).set("hainan_attribute_number4",null).set("hainan_attribute_number5",null).set("hainan_attribute_number6",null).set("hainan_attribute_number7",null).set("hainan_attribute_number8",null).update();
          //回调该月额度
          var hainan_used_quota_sql = "update tri_hainan_invoicing_quota set used_quota = used_quota - "+ rows[i].hainan_attribute_number1 +" where id = '"+ rows[i].hainan_attribute_number3 +"'";
          logmsg("=======hainan_used_quota_sql=======" + hainan_used_quota_sql)
          $.queryService.jdbcTemplate.update(hainan_used_quota_sql);
          //删除额度明细记录表
          var hainan_quota_hw_delete_sql = "delete from tri_hainan_hw_quota where shipment_gid = '"+ shipment_gid +"'";
          logmsg("=======hainan_quota_hw_delete_sql=======" + hainan_quota_hw_delete_sql)
          $.queryService.jdbcTemplate.update(hainan_quota_hw_delete_sql);
        }
      }
    }
  }
  var msg = ''
  if (status != 1 || status == 0) {
    //2021-05-08 gaoyang 采购驳回时发送邮件通知给被驳回人
    msg = rejectSendEmail($,rows,aux.reject,"采购");
  }
  //add 20210827 插入审批历史记录 by zm
  if (gid_union_fin != '') {
    shipapprovehis($,gid_union_fin,nowdate,user,remark,'二级财务','',"SH_PUR_APPROVED","TRINA.FIN_AUDIT");
  }

  if (gid_reject_pur != '') {
    shipapprovehis($,gid_reject_pur,nowdate,user,remark,aux.reject,'',"SH_PUR_REJECT",aux.reject);
  }

  if (msg != '') {
    response.message = "账号：[" + msg + "]未维护邮箱信息，无法发送驳回提醒邮件"
  }else {
    response.message = "操作成功"
  }
}
//2024 06 海南运营审批
actions.hn_operations_audit = function($,namespace,request,response){
    var queryName = namespace;
    var actionData = request.body;
    var aux = actionData.aux;
    logmsg("============aux============"+aux)
    var status = aux.status
    if (!status) {
      throw '请选择Confirm'
    }
    var rows =actionData.selectedRows;
    var user = $.userName;
    var sql  = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
    logmsg("============sql++++++"+sql)
    var user_num = $.jdbcTemplate.queryForList(sql);
    var gid_union_fin = '';//add 20210827 插入审批历史记录 by zm
    var gid_reject_pur = '';
    // var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
    if(user_num.size()>0){
      var user1  = user_num[0].label
    }else {
      var user1 = user
    }
    var nowdate = $.now();
    for(var i=0;i<rows.length;i++){
      var remark = aux.Remark
      var shipment_gid  = rows[i].shipment_gid
      // var shipment_remark = $.queryService.select("shipment").eq("shipment_gid", shipment_gid).findAll()
      if(remark != null && remark != ""){
        if(rows[i].remark != null && rows[i].remark != ""){
          remark = rows[i].remark+'\n'+user1+":"+remark
        }else {
          remark = user1+":"+remark
        }
      }else {
        if(rows[i].remark != null && rows[i].remark != ""){
          remark = rows[i].remark
        }
      }
      if(status == 1){
        //海南运营确认，更新下一个处理人字段
        $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
            .set("user_defined4_icon_gid", "TRINA.HN_OPERATIONS_APPROVED").set("user_defined6_icon_gid", "TRINA.FIN_AUDIT").set("remark",remark).set("hn_operations_user",user).set("hn_operations_date",nowdate).update()
        $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
            .set("user_defined4_icon_gid", "TRINA.HN_OPERATIONS_APPROVED").set("user_defined6_icon_gid", "TRINA.FIN_AUDIT").set("remark",remark).set("hn_operations_user",user).set("hn_operations_date",nowdate).update()
        if (i == 0){
          gid_union_fin = rows[i].shipment_gid
        }else {
          gid_union_fin  = gid_union_fin + ',' + rows[i].shipment_gid
        }

      }else {
        //2021-04-22 gaoyang 采购驳回，更新下一个处理人字段 备注不能为空
        if (aux.Remark == null || aux.Remark == '' || aux.Remark == undefined) {
          throw '驳回时，请填写备注'
        }
        if (aux.reject == null || aux.reject == '' || aux.reject == undefined) {
          throw '驳回时，请选择驳回对象'
        }
        $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
            .set("user_defined4_icon_gid", "TRINA.HN_OPERATIONS_REJECT").set("user_defined6_icon_gid", aux.reject).set("remark", remark).set("hn_operations_user", user).set("hn_operations_date", nowdate).update()
        $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
            .set("user_defined4_icon_gid", "TRINA.HN_OPERATIONS_REJECT").set("user_defined6_icon_gid", aux.reject).set("remark", remark).set("hn_operations_user", user).set("hn_operations_date", nowdate).update()
        //add 20210827 插入审批历史记录 by zm
        if (i == 0) {
          gid_reject_pur = rows[i].shipment_gid
        } else {
          gid_reject_pur = gid_reject_pur + ',' + rows[i].shipment_gid
        }
      }
    }
}
//补差采购审批
actions.pur_audit_c = function($,namespace,request,response){
  // logmsg("-------------------------wmstms_action start");
  var queryName = namespace;
  var actionData = request.body;
  var aux = actionData.aux;
  var status = aux.status
  if (!status) {
    throw '请选择Confirm'
  }
  var rows =actionData.selectedRows;
  var user = $.userName;
  var sql  = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
  logmsg("============sql++++++"+sql)
  var user_num = $.jdbcTemplate.queryForList(sql);
  // var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
  if(user_num.size()>0){
    var user1  = user_num[0].label
  }
  else{
    var user1  =user
  }
  var nowdate = $.now();
  for(var i=0;i<rows.length;i++){
    var remark = aux.Remark
    var shipment_cost_seqno  = rows[i].shipment_cost_seqno
    // var shipment_remark = $.queryService.select("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno).findAll()
    if(remark != null && remark != ""){
      if(rows[i].remark != null && rows[i].remark != ""){
        remark = rows[i].remark+'\n'+user1+":"+remark
      }else {
        remark = user1+":"+remark
      }
    }else {
      if(rows[i].remark != null && rows[i].remark != ""){
        remark = rows[i].remark
      }
    }
    if(status == 1){
      $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno)
          .set("user_defined4_icon_gid", "TRINA.SH_PUR_APPROVED").set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT").set("remark",remark).set("pur_audit_user",user).set("pur_audit_date",nowdate).update()
    }else{
      //采购驳回，更新下一个处理人字段 备注不能为空
      if (aux.Remark == null || aux.Remark == '' || aux.Remark == undefined) {
        throw '驳回时，请填写备注'
      }
      if (aux.reject == null || aux.reject == '' || aux.reject == undefined) {
        throw '驳回时，请选择驳回对象'
      }
      $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno).set("user_defined4_icon_gid", "TRINA.SH_PUR_REJECT").set("user_defined6_icon_gid", aux.reject).set("remark",remark).set("pur_audit_user",user).set("pur_audit_date",nowdate).update()
    }
  }
}
// //一级财务审批-2023-05-16 gaoyang 海南天合逻辑调整备份
// actions.fin1_audit = function($,namespace,request,response){
//   // logmsg("-------------------------wmstms_action start");
//   var queryName = namespace;
//   var actionData = request.body;
//   var aux = actionData.aux;
//   logmsg("============aux============"+aux)
//   var status = aux.status
//   if (!status) {
//     throw '请选择Confirm'
//   }
//   var rows =actionData.selectedRows;
//   var user = $.userName;
//   var sql  = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
//             logmsg("============sql++++++"+sql)
//   var user_num = $.jdbcTemplate.queryForList(sql);
//   var gid_union_pur = '';//add 20210827 插入审批历史记录 by zm
//   var gid_reject_fin1 = '';
//   // var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
//   if(user_num.size()>0){
//     var user1  = user_num[0].label
//   }
//   else {
//     var user1 = user
//   }
//   var nowdate = $.now();
//
//   //2022-05 gaoyang 查询海南天合开票额度和修改抬头
//   if (queryName == 'shipment_with_costCnQuery' || queryName == 'shipment_with_costCnQuery_log' || queryName == 'shipment_costCnQuery_op' || queryName == 'shipment_with_cost_cnViewQuery'){
//     //国内
//     var hainan_msg = "";
//     // 开票额度
//     var now_date = new Date();  //日期
//     var select_date = now_date.getFullYear() + '-' + common.getMonthToMon(now_date.getMonth());
//     var hainan_invoicing_quota = $.queryService.select("hainan_invoicing_quota").eq("year_month",select_date).findAll();
//     logmsg("============hainan_invoicing_quota============"+hainan_invoicing_quota)
//     if (hainan_invoicing_quota.size() == 1) {
//       var invoicing_quota = hainan_invoicing_quota[0].invoicing_quota;  //月额度
//       var used_quota = isNullOrEmpAdu(hainan_invoicing_quota[0].used_quota) ? 0 : hainan_invoicing_quota[0].used_quota; //已用额度
//       var new_hainan_inv_id = hainan_invoicing_quota[0].id;
//     }else if (hainan_invoicing_quota.size() <= 0) {
//       // 新增海南天合的月度开票额度信息
//       var hainan_basequery = $.queryService.select("basequery").eq("query_type","HAINAN_INVOICING_QUOTA").findAll();
//       logmsg("============hainan_basequery============"+hainan_basequery);
//       if (hainan_basequery.size() > 0) {
//         var new_invoicing_quota = hainan_basequery[0].des;
//         var new_hainan_inv = common.hashMap();
//
//         var invoicing_quota = parseFloat(hainan_basequery[0].des);  //月额度
//         var used_quota = 0; //已用额度
//
//         var hainan_nextvalSql = "select SEQ_HAINAN_INV_ID.NEXTVAL nextval from dual"
//         var hainan_nextvalList = $.getQueryService().getJdbcTemplate().queryForList(hainan_nextvalSql)
//         var new_hainan_inv_id = hainan_nextvalList.get(0).get("nextval")
//
//         // new_hainan_inv.put("id",new_hainan_inv_id);
//         // new_hainan_inv.put("year_month",select_date);
//         // new_hainan_inv.put("invoicing_quota",invoicing_quota);
//         // new_hainan_inv.put("used_quota",used_quota);
//         // $.queryService.insert("hainan_invoicing_quota",new_hainan_inv);
//         var insert_hainan_quota_sql = "INSERT INTO TRI_HAINAN_INVOICING_QUOTA (ID, YEAR_MONTH, INVOICING_QUOTA, USED_QUOTA )VALUES( "+ new_hainan_inv_id +", '"+ select_date +"', "+ invoicing_quota +", "+ used_quota +" )"
//         logmsg("====insert_hainan_quota_sql====" + insert_hainan_quota_sql);
//         $.queryService.jdbcTemplate.update(insert_hainan_quota_sql);
//
//       }else {
//         //未维护海南每月开票额度信息
//       }
//     }else {
//       hainan_msg = "出错，[" + select_date + "]维护了多条海南天合的月度开票额度信息"
//       logmsg("==================" + hainan_msg);
//     }
//     logmsg("============invoicing_quota============"+invoicing_quota)
//     logmsg("============used_quota============"+used_quota)
//     logmsg("============new_hainan_inv_id============"+new_hainan_inv_id)
//
//     //加成比例
//     // var erp_addition_proportions_sql = "select * from CUX3_OTM_FRT_RATE_V@otm_TO_erp";
//     var erp_addition_proportions_sql = "select * from tri_frt_rate";
//     var erp_addition_proportions = $.queryService.jdbcTemplate.queryForList(erp_addition_proportions_sql);
//     var addition_proportions = common.hashMap();
//     for (var erpi = 0; erpi < erp_addition_proportions.length; erpi++) {
//       if (!addition_proportions[erp_addition_proportions[erpi].org_id]) {
//         addition_proportions[erp_addition_proportions[erpi].org_id] = erp_addition_proportions[erpi].frt_rate
//       }
//     }
//     logmsg("============erp_addition_proportions============"+erp_addition_proportions)
//     logmsg("============addition_proportions============"+addition_proportions)
//
//     //需要修改的销售区域
//     var hainan_settlement_heads = $.queryService.select("basequery").eq("query_type","SETTLEMENT_TO_HAINAN").isNull("is_active").findAll();
//     logmsg("============hainan_settlement_heads============"+hainan_settlement_heads)
//
//     //需要修改的结算公司
//     var hainan_clear_company_heads = $.queryService.select("basequery").eq("query_type","CLEAR_COMPANY_TO_HAINAN").findAll();
//     logmsg("============hainan_clear_company_heads============"+hainan_clear_company_heads)
//   }
//
//   for(var i=0;i<rows.length;i++){
//     var remark = aux.Remark
//     var shipment_gid  = rows[i].shipment_gid
//     // var shipment_remark = $.queryService.select("shipment").eq("shipment_gid", shipment_gid).findAll()
//     if(remark != null && remark != ""){
//     if(rows[i].remark != null && rows[i].remark != ""){
//       remark = rows[i].remark+'\n'+user1+":"+remark
//     }
//     else {
//       remark = user1+":"+remark
//     }
//     }
//     else {
//       if(rows[i].remark != null && rows[i].remark != ""){
//         remark = rows[i].remark
//       }
//     }
// 	  if(status == 1){
//       //2021-04-28 gaoyang 新增校验[成本中心，预算号，明细的ERP类别，会计科目]
//       var attribute4 = rows[i].attribute4;
//       var budget_id = rows[i].budget_id;
//       var shipment_costQuery = $.queryService.select("shipment_costQuery").eq("shipment_gid",rows[i].shipment_gid).findAll();
//       logmsg("============shipment_costQuery============"+shipment_costQuery)
//       //校验成本中心和预算号
//       if (attribute4 == null || attribute4 == '' || attribute4 == undefined) {
//         throw "运单：【" + rows[i].shipment_gid + "】成本中心不能为空"
//       }
//       if (budget_id == null || budget_id == '' || budget_id == undefined) {
//         throw "运单：【" + rows[i].shipment_gid + "】预算号不能为空"
//       }
//       for (var j = 0; j < shipment_costQuery.length; j++) {
//         if (shipment_costQuery[j].accessorial == null || shipment_costQuery[j].accessorial == '' || shipment_costQuery[j].accessorial == undefined) {
//           throw "运单：【" + rows[i].shipment_gid + "】的明细的会计科目不能为空"
//         }
//         if (shipment_costQuery[j].erp_type1 == null || shipment_costQuery[j].erp_type1 == '' || shipment_costQuery[j].erp_type1 == undefined) {
//           throw "运单：【" + rows[i].shipment_gid + "】的明细的ERP类别不能为空"
//         }
//       }
//       //2021-04-22 gaoyang 一级财务确认，更新下一个处理人字段
// 		  var clear_company = rows[i].attribute3
// 		  if (clear_company =='TCZ[N]'){
// 			  clear_company = "TCZ"
// 		  }
// 		  if(clear_company =='TST[N]'){
// 			  clear_company = "TST"
// 		  }
// 		  var check_num_list = $.jdbcTemplate.queryForList("select count(1) num from tri_erp_id where code='" + clear_company + "'")
// 		  //2021-09-29 gaoyang 一级财务确认，更新内部结算公司代码
// 		  var attribute3_inner = rows[i].attribute3_inner;
//           var check_num_list_inner = common.arrayList();
// 		  if (attribute3_inner != null && attribute3_inner != undefined && attribute3_inner != '') {
// 			check_num_list_inner = $.jdbcTemplate.queryForList("select id from tri_erp_id where code='" + attribute3_inner + "'")
// 				  logmsg("=====check_num_list_inner=====" + check_num_list_inner)
// 		  }
// 		  if(check_num_list[0].num > 0){
// 			  var erp_id_list = $.jdbcTemplate.queryForList("select id from tri_erp_id where code='"+clear_company+"'")
// 			  logmsg("===="+"select id from tri_erp_id where code='"+clear_company+"'"+"=====")
// 			  var erp_id = erp_id_list[0].id
// 			  logmsg("======="+erp_id+"======")
// 			  if (rows[i].inco_term_gid == 'FOB' && rows[i].attribute_number5 == 1) {
// 				//如果是FOB陆运业务，则更新shipment_cost的内部结算公司代码
// 				var update_shipment_cost_sql = "update shipment_cost sc set sc.internal_erpid = (select id from tri_erp_id where code = sc.clearing_company_internal), sc.user_defined4_icon_gid='TRINA.SH_FIN1_APPROVED', sc.user_defined6_icon_gid = 'TRINA.PUR_AUDIT', sc.remark = '"+ remark +"', sc.fin1_audit_user = '"+ user +"', sc.fin1_audit_date = sysdate - 1/3 where sc.shipment_gid = '"+ shipment_gid +"'"
// 				logmsg("=====update_shipment_cost_sql=====" + update_shipment_cost_sql)
// 				$.queryService.jdbcTemplate.update(update_shipment_cost_sql)
// 			  }else {
// 				$.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
// 				  .set("user_defined4_icon_gid", "TRINA.SH_FIN1_APPROVED")
// 				  .set("user_defined6_icon_gid", "TRINA.PUR_AUDIT")
// 				  .set("remark",remark)
// 				  .set("fin1_audit_user",user)
// 				  .set("fin1_audit_date",nowdate)
// 				  .update()
// 			  }
//
//         //2022-05 gaoyang 海南天合结算
//         var hn_result = common.hashMap();
//         var hn_flag = false;
//         if (queryName == 'shipment_with_costCnQuery' || queryName == 'shipment_with_costCnQuery_log' || queryName == 'shipment_costCnQuery_op' || queryName == 'shipment_with_cost_cnViewQuery'){
//           //国内
//           used_quota = parseFloat(used_quota.toString());
//           invoicing_quota = parseFloat(invoicing_quota.toString());
//           logmsg("============used_quota=========="+used_quota)
//           logmsg("============invoicing_quota=========="+invoicing_quota)
//           if (used_quota < invoicing_quota) {
//             //未超过额度
//             logmsg("============rows[i].attribute17=========="+rows[i].attribute17)
//             if (!isNullOrEmpAdu(rows[i].attribute17)) {
//               for (var h2 = 0; h2 < hainan_settlement_heads.length; h2++) {
//                 if (rows[i].attribute17.indexOf(hainan_settlement_heads[h2].des) >= 0) {
//                   logmsg("============used_quota======3333======"+used_quota)
//                   //检查是否为需要修改的销售区域
//                   logmsg("============rows[i].attribute17============"+rows[i].attribute17)
//                   logmsg("============hainan_settlement_heads[h2].des============"+hainan_settlement_heads[h2].des)
//                   for (var h3 = 0; h3 < hainan_clear_company_heads.length; h3++) {
//                     //检查是否为需要修改的结算公司
//                     if (rows[i].attribute3.indexOf(hainan_clear_company_heads[h3].des) >= 0) {
//                       hn_flag = true;
//                       hn_result = settlementToHainan($,rows[i],invoicing_quota,used_quota,new_hainan_inv_id,addition_proportions,erp_id);
//                       logmsg("============hn_result============"+hn_result)
//                       if (!isNullOrEmpAdu(hn_result.new_used_quota)) {
//                         used_quota = hn_result.new_used_quota
//                       }
//                       break;
//                     }
//                   }
//                   break;
//                 }
//               }
//             }
//           }
//         }
//
// 				if (check_num_list_inner.size() > 0) {
//           if ((queryName == 'shipment_with_costCnQuery' || queryName == 'shipment_with_costCnQuery_log' || queryName == 'shipment_costCnQuery_op' || queryName == 'shipment_with_cost_cnViewQuery') && isNullOrEmpAdu(hn_result.msg) && hn_flag){
//             $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
//             .set("user_defined4_icon_gid", "TRINA.SH_FIN1_APPROVED")
//             .set("user_defined6_icon_gid", "TRINA.PUR_AUDIT")
//             .set("remark",remark)
//             .set("fin1_audit_user",user)
//             .set("fin1_audit_date",nowdate)
//             .set("attribute_number9",erp_id)
//             .set("hainan_attribute1",hn_result.hainan1) //海南结算公司
//             .set("hainan_attribute2",hn_result.hainan2) //预算号
//             .set("hainan_attribute_number1",hn_result.cost_new) //新费用
//             .set("hainan_attribute_number2",hn_result.cost_old) //原费用
//             .set("hainan_attribute_number3",new_hainan_inv_id)  //额度记录表id
//             .set("hainan_attribute_number4",hn_result.hainan3)  //ERPID
//             .set("hainan_attribute_number5",hn_result.cost_new)  //占用额度
//             .set("hainan_attribute_number6",1)  //正向汇率
//             .set("hainan_attribute_number7",1)  //反向汇率
//             .set("hainan_attribute_number8",hn_result.addition_proportion)  //加成比例
//             .set("attribute3_inner_erpid",check_num_list_inner[0].id)
//             .update();
//
//             //插入海南天合明细记录表
//             var insert_hainanhw_sql = "INSERT INTO tri_hainan_hw_quota (ID, SHIPMENT_GID, HAINAN_QUOTA_ID, USED_QUOTA, INSERT_DATE) (SELECT SEQ_HAINAN_HW_ID.NEXTVAL, '"+ shipment_gid +"', "+ new_hainan_inv_id +", "+ hn_result.cost_new +", SYSDATE -1/3 FROM DUAL)";
//             logmsg("======insert_hainanhw_sql1======" + insert_hainanhw_sql);
//             $.queryService.jdbcTemplate.update(insert_hainanhw_sql);
//           }else {
//             $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
//             .set("user_defined4_icon_gid", "TRINA.SH_FIN1_APPROVED")
//             .set("user_defined6_icon_gid", "TRINA.PUR_AUDIT")
//             .set("remark",remark)
//             .set("fin1_audit_user",user)
//             .set("fin1_audit_date",nowdate)
//             .set("attribute_number9",erp_id)
//             .set("attribute3_inner_erpid",check_num_list_inner[0].id)
//             .update()
//           }
// 				}else {
//           if ((queryName == 'shipment_with_costCnQuery' || queryName == 'shipment_with_costCnQuery_log' || queryName == 'shipment_costCnQuery_op' || queryName == 'shipment_with_cost_cnViewQuery') && isNullOrEmpAdu(hn_result.msg) && hn_flag){
//   				  $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
//   					.set("user_defined4_icon_gid", "TRINA.SH_FIN1_APPROVED")
//   					.set("user_defined6_icon_gid", "TRINA.PUR_AUDIT")
//   					.set("remark",remark)
//   					.set("fin1_audit_user",user)
//   					.set("fin1_audit_date",nowdate)
//   					.set("attribute_number9",erp_id)
//             .set("hainan_attribute1",hn_result.hainan1) //海南结算公司
//             .set("hainan_attribute2",hn_result.hainan2) //预算号
//             .set("hainan_attribute_number1",hn_result.cost_new) //新费用
//             .set("hainan_attribute_number2",hn_result.cost_old) //原费用
//             .set("hainan_attribute_number3",new_hainan_inv_id)  //额度记录表id
//             .set("hainan_attribute_number4",hn_result.hainan3)  //ERPID
//             .set("hainan_attribute_number5",hn_result.cost_new)  //占用额度
//             .set("hainan_attribute_number6",1)  //正向汇率
//             .set("hainan_attribute_number7",1)  //反向汇率
//             .set("hainan_attribute_number8",hn_result.addition_proportion)  //加成比例
//   					.update();
//
//             //插入海南天合明细记录表
//             var insert_hainanhw_sql = "INSERT INTO tri_hainan_hw_quota (ID, SHIPMENT_GID, HAINAN_QUOTA_ID, USED_QUOTA, INSERT_DATE) (SELECT SEQ_HAINAN_HW_ID.NEXTVAL, '"+ shipment_gid +"', "+ new_hainan_inv_id +", "+ hn_result.cost_new +", SYSDATE -1/3 FROM DUAL)";
//             logmsg("======insert_hainanhw_sql2======" + insert_hainanhw_sql);
//             $.queryService.jdbcTemplate.update(insert_hainanhw_sql);
//           }else {
//   				  $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
//   					.set("user_defined4_icon_gid", "TRINA.SH_FIN1_APPROVED")
//   					.set("user_defined6_icon_gid", "TRINA.PUR_AUDIT")
//   					.set("remark",remark)
//   					.set("fin1_audit_user",user)
//   					.set("fin1_audit_date",nowdate)
//   					.set("attribute_number9",erp_id)
//   					.update()
//           }
// 				}
//         //add 20210827 插入审批历史记录 by zm
//         if (i == 0){
//           gid_union_pur = rows[i].shipment_gid
//         }else {
//           gid_union_pur  = gid_union_pur + ',' + rows[i].shipment_gid
//         }
// 		  }else{
// 			  throw("结算公司"+clear_company+"找不到对应的ERP ID ，请联系IT人员")
// 		  }
// 	  }else{
//       //2021-04-22 gaoyang 一级财务驳回，更新下一个处理人字段 备注不能为空
//       if (aux.Remark == null || aux.Remark == '' || aux.Remark == undefined) {
//         throw '驳回时，请填写备注'
//       }
//       if (aux.reject == null || aux.reject == '' || aux.reject == undefined) {
//         throw '驳回时，请选择驳回对象'
//       }
//       $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
//       .set("user_defined4_icon_gid", "TRINA.SH_REJECT")
//       .set("user_defined6_icon_gid", aux.reject).set("remark",remark).set("fin1_audit_user",user).set("fin1_audit_date",nowdate).update()
//       $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
//       .set("user_defined4_icon_gid", "TRINA.SH_REJECT")
//       .set("user_defined6_icon_gid", aux.reject).set("remark",remark).set("fin1_audit_user",user).set("fin1_audit_date",nowdate).update()
//       //add 20210827 插入审批历史记录 by zm
//             if (i == 0){
//               gid_reject_fin1 = rows[i].shipment_gid
//             }else {
//               gid_reject_fin1  = gid_reject_fin1 + ',' + rows[i].shipment_gid
//             }
//     }
//   }
//   //add 20210827 插入审批历史记录 by zm
// if (gid_union_pur != '')  {
//                 shipapprovehis($,gid_union_pur,nowdate,user,remark,'采购','',"SH_FIN1_APPROVED","TRINA.PUR_AUDIT");
//   }
//
// if (gid_reject_fin1 != '') {
//                   shipapprovehis($,gid_reject_fin1,nowdate,user,remark,aux.reject,'',"SH_FIN1_REJECT",aux.reject);
//     }
//   var msg = ''
//   if (status != 1 || status == 0) {
//     //2021-05-08 gaoyang 一级财务驳回时发送邮件通知给被驳回人
//     msg = rejectSendEmail($,rows,aux.reject,"财务");
//   }
//   if (msg != '') {
//     response.message = "账号：[" + msg + "]未维护邮箱信息，无法发送驳回提醒邮件"
//   }else {
//     response.message = "操作成功"
//   }
// }
//补差一级财务审批
actions.fin1_audit_c = function($,namespace,request,response){
  // logmsg("-------------------------wmstms_action start");
  var queryName = namespace;
  var actionData = request.body;
  var aux = actionData.aux;
  var status = aux.status
  if (!status) {
    throw '请选择Confirm'
  }
  var rows =actionData.selectedRows;
  var user = $.userName;
  var sql  = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
  logmsg("============sql++++++"+sql)
  var user_num = $.jdbcTemplate.queryForList(sql);
  // var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
  if(user_num.size()>0){
    var user1  = user_num[0].label
  }
  else {
    var user1=user
  }
  var nowdate = $.now();
  for(var i=0;i<rows.length;i++){
    var remark = aux.Remark
    var shipment_cost_seqno  = rows[i].shipment_cost_seqno
    // var shipment_remark = $.queryService.select("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno).findAll()
    if(remark != null && remark != ""){
      if(rows[i].remark != null && rows[i].remark != ""){
        remark = rows[i].remark+'\n'+user1+":"+remark
      }
      else {
        remark = user1+":"+remark
      }
    }
    else {
      if(rows[i].remark != null && rows[i].remark != ""){
        remark = rows[i].remark
      }
    }
    if(status == 1){
      $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno)
          .set("user_defined4_icon_gid", "TRINA.SH_FIN1_APPROVED").set("user_defined6_icon_gid", "TRINA.FIN_AUDIT").set("remark",remark).set("fin1_audit_user",user).set("fin1_audit_date",nowdate).update()
    }
    else{
      //一级财务驳回，更新下一个处理人字段 备注不能为空
      if (aux.Remark == null || aux.Remark == '' || aux.Remark == undefined) {
        throw '驳回时，请填写备注'
      }
      if (aux.reject == null || aux.reject == '' || aux.reject == undefined) {
        throw '驳回时，请选择驳回对象'
      }
      // $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno)
      // .set("user_defined4_icon_gid", "TRINA.SH_REJECT").set("remark",remark).set("fin1_audit_user",user).set("fin1_audit_date",nowdate).update()
      $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno).set("user_defined4_icon_gid", "TRINA.SH_REJECT").set("user_defined6_icon_gid", aux.reject).set("remark",remark).set("pur_audit_user",user).set("pur_audit_date",nowdate).update()
    }
  }
}
// ERP类型  COST_TYPE_TO_ERP_TYPE   cost.accessorial_code_gid费用类型+成本中心类型(COST_CENTER_TO_CC_TYPE 的源字段1) == erp类型
// 会计科目 COST_TYPE_TO_ACCESSORIAL_CODE  费用类型+成本中心类型  == erp 会计科目
// 预算号  COST_CENTER_TO_BUDGET_NO    ATTRIBUTE4成本中心  == erp预算号
//
// 1、结算管理增加显示字段：结算公司ATTRIBUTE3、ATTRIBUTE4成本中心、or.attribute10销售区域、 erp 预算号(根据成本中心maping)、
// cost_type=A and IS_WEIGHTED= N明细附加费总和、cost_type=B and IS_WEIGHTED= N基础费用总和
// 2、page也加
//  item增加 会计科目 和 ERP类型
// 3、结算管理审批二级财务审批 把当前预算号更新到sp.att18,会计科目更新到COST.accessorial_code  ,ERP类型更新到cost.erp_type
// 4、补差费用的二级财务审批 会计科目更新到COST.accessorial_code  ,ERP类型更新到cost.erp_type
// 5、对账单字段修改
//二级财务审批
actions.fin_audit = function($,namespace,request,response){
  // logmsg("-------------------------wmstms_action start");
  var queryName = namespace;
  var actionData = request.body;
  var aux = actionData.aux;
  var gid_union_fin = '';//add 20210827 插入审批历史记录 by zm
  var gid_reject_fin = '';
  logmsg("============aux============"+aux)
  var status = aux.status
  if (!status) {
    throw '请选择Confirm'
  }
  var rows =actionData.selectedRows;
  var user = $.userName;
  var sql  = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
  logmsg("============sql++++++"+sql)
  var user_num = $.jdbcTemplate.queryForList(sql);
  // var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
  if(user_num.size()>0){
    var user1  = user_num[0].label
  }
  else {
    var user1 = user
  }
  var nowdate = $.now();
  for(var i=0;i<rows.length;i++){
    //2021-04-22 gaoyang 二级财务确认，更新下一个处理人字段
    var remark = aux.Remark
    var shipment_gid  = rows[i].shipment_gid
    var erpbudget  = rows[i].budget_id
    // var shipment_remark = $.queryService.select("shipment").eq("shipment_gid", shipment_gid).findAll()
    if(remark != null && remark != ""){
      if(rows[i].remark != null ){
        remark = rows[i].remark+'\n'+user1+":"+remark
      }
      else {
        remark = user1+":"+remark
      }
    }
    else {
      if(rows[i].remark != null && rows[i].remark != ""){
        remark = rows[i].remark
      }
    }
    if(status == 1){
      logmsg("=====erpbudget=="+erpbudget)
      logmsg("=====remark=="+remark)
      $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_FIN_APPROVED").set("user_defined6_icon_gid", "TRINA.SH_FIN_APPROVED").set("remark",remark).set("fin_audit_user",user).set("fin_audit_date",nowdate).update()
      //更新会计科目更新到COST.accessorial_code  ,ERP类型更新到cost.erp_type
      var shipment_cost_data = $.queryService.select("shipment_costQuery").eq("shipment_gid", shipment_gid).findAll()
      if(shipment_cost_data.length>0){
        for(var j=0 ;j<shipment_cost_data.length; j++){
          var shipment_cost_seqno = shipment_cost_data[j].shipment_cost_seqno
          var accessorial = shipment_cost_data[j].accessorial
          var erp_type1 = shipment_cost_data[j].erp_type1
          var tax_rate1 =shipment_cost_data[j].tax_rate1


          if(accessorial != null){
            $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno)
                .set("accessorial_code", accessorial).update()
          }
          if(erp_type1 != null){
            $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno)
                .set("erp_type",erp_type1).update()
          }
          if(tax_rate1 != null){
            $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno)
                .set("tax_rate",tax_rate1).update()
          }
        }
      }
      //把当前预算号更新到sp.att18.//测试案例TRINA.S18041800039
      $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_FIN_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.SH_FIN_APPROVED")
          .set("remark",remark).set("fin_audit_user",user)
          .set("fin_audit_date",nowdate)
          .update()
      if(erpbudget != null){
        $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
            .set("attribute18",erpbudget)
            .update()
        //add 20210827 插入审批历史记录 by zm
      }
      if (i == 0){
        gid_union_fin = rows[i].shipment_gid
      }else {
        gid_union_fin  = gid_union_fin + ',' + rows[i].shipment_gid
      }
    }else{
      //2021-04-22 gaoyang 二级财务驳回，更新下一个处理人字段 备注不能为空
      if (aux.Remark == null || aux.Remark == '' || aux.Remark == undefined) {
        throw '驳回时，请填写备注'
      }
      if (aux.reject == null || aux.reject == '' || aux.reject == undefined) {
        throw '驳回时，请选择驳回对象'
      }
      $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_REJECT").set("user_defined6_icon_gid", aux.reject).set("remark",remark).set("fin_audit_user",user).set("fin_audit_date",nowdate).update()
      $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_REJECT").set("user_defined6_icon_gid", aux.reject).set("remark",remark).set("fin_audit_user",user).set("fin_audit_date",nowdate).update()
      //22-05-31 gaoyang 国内二级财务驳回时，如果有海南天合标志，则清空记录，并且回调已用额度
      if (queryName == 'shipment_with_costCnQuery' || queryName == 'shipment_with_costCnQuery_log' || queryName == 'shipment_costCnQuery_op' || queryName == 'shipment_with_cost_cnViewQuery'){
        //是国内
        if (aux.reject == 'TRINA.FIN1_AUDIT' || aux.reject == 'TRINA.SER_AUDIT' || aux.reject == 'TRINA.LOG_AUDIT') {
          //驳回至采购之前
          if (rows[i].hainan_attribute_number3 != null && rows[i].hainan_attribute_number3 != undefined && rows[i].hainan_attribute_number3 != '') {
            //有海南天合标记
            $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid).set("hainan_attribute1",null).set("hainan_attribute2",null).set("hainan_attribute3",null).set("hainan_attribute_number1",null).set("hainan_attribute_number2",null).set("hainan_attribute_number3",null).set("hainan_attribute_number4",null).set("hainan_attribute_number5",null).set("hainan_attribute_number6",null).set("hainan_attribute_number7",null).set("hainan_attribute_number8",null).update();
            //回调该月额度
            var hainan_used_quota_sql = "update tri_hainan_invoicing_quota set used_quota = used_quota - "+ rows[i].hainan_attribute_number1 +" where id = '"+ rows[i].hainan_attribute_number3 +"'";
            logmsg("=======hainan_used_quota_sql=======" + hainan_used_quota_sql)
            $.queryService.jdbcTemplate.update(hainan_used_quota_sql);
            //删除额度明细记录表
            var hainan_quota_hw_delete_sql = "delete from tri_hainan_hw_quota where shipment_gid = '"+ shipment_gid +"'";
            logmsg("=======hainan_quota_hw_delete_sql=======" + hainan_quota_hw_delete_sql)
            $.queryService.jdbcTemplate.update(hainan_quota_hw_delete_sql);
          }
        }
      }

      //add 20210827 插入审批历史记录 by zm
      if (i == 0){
        gid_reject_fin = rows[i].shipment_gid
      }else {
        gid_reject_fin  = gid_reject_fin + ',' + rows[i].shipment_gid
      }
    }
  }
  var msg = ''
  if (status != 1 || status == 0) {
    //2021-05-08 gaoyang 二级财务驳回时发送邮件通知给被驳回人
    msg = rejectSendEmail($,rows,aux.reject,"财务");
  }
  //add 20210827 插入审批历史记录 by zm
  if (gid_union_fin != '') {
    shipapprovehis($,gid_union_fin,nowdate,user,remark,'','',"SH_FIN_APPROVED","SH_FIN_APPROVED");
  }

  if (gid_reject_fin != '') {
    shipapprovehis($,gid_reject_fin,nowdate,user,remark,aux.reject,'',"SH_REJECT",aux.reject);
  }
  if (msg != '') {
    response.message = "账号：[" + msg + "]未维护邮箱信息，无法发送驳回提醒邮件"
  }else {
    response.message = "操作成功"
  }
}
//补差二级财务审批
actions.fin_audit_c = function($,namespace,request,response){
  // logmsg("-------------------------wmstms_action start");
  var queryName = namespace;
  var actionData = request.body;
  var aux = actionData.aux;
  var status = aux.status
  if (!status) {
    throw '请选择Confirm'
  }
  var rows =actionData.selectedRows;
  var user = $.userName;
  var sql  = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
  logmsg("============sql++++++"+sql)
  var user_num = $.jdbcTemplate.queryForList(sql);
  // var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
  if(user_num.size()>0){
    var user1  = user_num[0].label
  }
  else {
    var user1 = user
  }
  var nowdate = $.now();
  for(var i=0;i<rows.length;i++){
    var remark = aux.Remark
    var shipment_cost_seqno  = rows[i].shipment_cost_seqno
    // var shipment_remark = $.queryService.select("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno).findAll()
    if(remark != null && remark != ""){
      if(rows[i].remark != null ){
        remark = rows[i].remark+'\n'+user1+":"+remark
      }
      else {
        remark = user1+":"+remark
      }
    }
    else {
      if(rows[i].remark != null && rows[i].remark != ""){
        remark = rows[i].remark
      }
    }
    if(status == 1){
      $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno)
          .set("user_defined4_icon_gid", "TRINA.SH_FIN_APPROVED").set("user_defined6_icon_gid", "TRINA.SH_FIN_APPROVED").set("remark",remark).set("fin_audit_user",user).set("fin_audit_date",nowdate).update()
      //更新会计科目更新到COST.accessorial_code  ,ERP类型更新到cost.erp_type
      var shipment_cost_data = $.queryService.select("shipment_costQuery").eq("shipment_cost_seqno", shipment_cost_seqno).findAll()
      var accessorial = shipment_cost_data[0].accessorial
      var erp_type1 = shipment_cost_data[0].erp_type1
      var tax_rate1 = shipment_cost_data[0].tax_rate1


      if(accessorial != null){
        $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno)
            .set("accessorial_code", accessorial).update()
      }
      if(erp_type1 != null){
        $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno)
            .set("erp_type",erp_type1).update()
      }
      if(tax_rate1 != null){
        $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno)
            .set("tax_rate",tax_rate1).update()
      }
    }
    else{
// $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno)
//   .set("user_defined4_icon_gid", "TRINA.SH_REJECT").set("remark",remark).set("fin_audit_user",user).set("fin_audit_date",nowdate).update()
      //一级财务驳回，更新下一个处理人字段 备注不能为空
      if (aux.Remark == null || aux.Remark == '' || aux.Remark == undefined) {
        throw '驳回时，请填写备注'
      }
      if (aux.reject == null || aux.reject == '' || aux.reject == undefined) {
        throw '驳回时，请选择驳回对象'
      }
      $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno).set("user_defined4_icon_gid", "TRINA.SH_REJECT").set("user_defined6_icon_gid", aux.reject).set("remark",remark).set("pur_audit_user",user).set("pur_audit_date",nowdate).update()
    }
  }
}
// 结算管理：
// 待审核 TRINA.SH_FIN_NEW
// 承运商通过 TRINA.SH_SERV_APPROVED
// 财务驳回 TRINA.SH_REJECT
// 物流审核 TRINA.SH_LOG_APPROVED
// 物流驳回 TRINA.SH_LOG_REJECT
// 采购审核 TRINA.SH_PUR_APPROVED
// 采购驳回 TRINA.SH_PUR_REJECT
// 一级财务通过 TRINA.SH_FIN1_APPROVED
// 二级财务通过 TRINA.SH_FIN_APPROVED

//海外关务审批
actions.cus_audit = function($,namespace,request,response){
  var queryName = namespace;
  var actionData = request.body;
  var rows = actionData.selectedRows;
  var aux = actionData.aux;
  var status = aux.status
  var gid_union_doc = '';//add 20210827 插入审批历史记录 by zm
  var gid_union_fin1 = '';
  var gid_reject_cus = '';
  if (!status) {
    throw '请选择Confirm'
  }
  var user = $.userName;
  logmsg("=========aux=========" + aux);
  var sql  = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
  logmsg("============sql++++++"+sql)
  var user_num = $.jdbcTemplate.queryForList(sql);
  // var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
  if(user_num.size()>0){
    var user1  = user_num[0].label
  }
  else {
    var user1 = user
  }
  var nowdate = $.now();
  for(var i =0 ;i<rows.length;i++){
    var remark = aux.Remark
    var shipment_gid  = rows[i].shipment_gid
    // var shipment_remark = $.queryService.select("shipment").eq("shipment_gid", shipment_gid).findAll()
    if(remark != null && remark != ""){
      if(rows[i].remark != null ){
        remark = rows[i].remark+'\n'+user1+":"+remark
      }else {
        remark = user1+":"+remark
      }
    }else {
      if(rows[i].remark != null && rows[i].remark != ""){
        remark = rows[i].remark
      }
    }
    if(status == 1){
      //2021-04-28 gaoyang 海外关务确认，更新下一个处理人
      var shipment_costQuery = $.queryService.select("shipment_costQuery").eq("shipment_gid",shipment_gid).findAll();
      var doc = true;
      for (var j = 0; j < shipment_costQuery.length; j++) {
        // if (shipment_costQuery[j].accessorial_code_gid__accessorial_code_xid == '改单费' || shipment_costQuery[j].accessorial_code_gid__accessorial_code_xid == '电放费') {
        //   doc = false;
        //   break;
        // }
        if (shipment_costQuery[j].accessorial_code_gid__accessorial_code_xid == '改单费' || shipment_costQuery[j].accessorial_code_gid__accessorial_code_xid == '电放费') {
          if (rows[i].orr__attribute14.toString().match("备货") == null && rows[i].orr__attribute14.toString().match("TJP") == null && rows[i].orr__attribute14.toString().match("TAU") == null && rows[i].orr__attribute14.toString().match("TSW") == null && rows[i].orr__attribute14.toString().match("TUS") == null && rows[i].orr__attribute14.toString().match("TSA") == null && rows[i].orr__attribute14.toString().match("TEDC") == null && rows[i].orr__attribute14.toString().match("TVN") == null && rows[i].orr__attribute14.toString().match("TTL") == null && rows[i].orr__attribute14.toString().match("TIGER") == null && rows[i].orr__attribute14.toString().match("泰国") == null && rows[i].orr__attribute14.toString().match("越南") == null) {
            // 收货人不含这十个字符串的，则进入单证
            // 若有改单费/电放费进入单证审核，则判断pi号第一段是否为:TAU/TJP/TMX,是则自动跳过，否则需要审核
            var pi_check = rows[i].attribute2.toString().split("-")[0];
            logmsg("=========attribute2=========" + rows[i].attribute2)
            logmsg("=========shipment_gid=========" + shipment_gid)
            logmsg("=========pi_check=========" + pi_check)
            if (pi_check != "TAU" && pi_check != "TJP" && pi_check != "TMX") {
              doc = false;
            }
            break;
          }
        }
      }
      logmsg("=========orr__attribute14=======" + rows[i].orr__attribute14)
      // logmsg("=========备货=======" + rows[i].orr__attribute14.toString().match("备货"))
      // logmsg("=========TJP========" + rows[i].orr__attribute14.toString().match("TJP"))
      if (doc) {
        //跳过单证
        $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
            .set("user_defined4_icon_gid", "TRINA.SH_DOC_APPROVED")
            .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT").set("remark",remark).set("cus_audit_user",user).set("cus_audit_date",nowdate).set("doc_audit_user","TRINA.ADMIN").set("doc_audit_date",nowdate).update()
        $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
            .set("user_defined4_icon_gid", "TRINA.SH_DOC_APPROVED")
            .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT").set("remark",remark).set("cus_audit_user",user).set("cus_audit_date",nowdate).set("doc_audit_user","TRINA.ADMIN").set("doc_audit_date",nowdate).update()
        //add 20210827 插入审批历史记录 by zm
        if (i == 0){
          gid_union_fin1 = rows[i].shipment_gid
        }else {
          gid_union_fin1  = gid_union_fin1 + ',' + rows[i].shipment_gid
        }
      }else {
        // if (rows[i].orr__attribute14.toString().match("备货") != null || rows[i].orr__attribute14.toString().match("TJP") != null || rows[i].orr__attribute14.toString().match("TAU") != null || rows[i].orr__attribute14.toString().match("TSW") != null || rows[i].orr__attribute14.toString().match("TUS") != null || rows[i].orr__attribute14.toString().match("TSP") != null) {
        //   // 2021-06-28 单证提出结算公司为TAU的，自动通过单证
        //   //订单收货人包含备货或TJP的自动通过单证
        //   $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
        //   .set("user_defined4_icon_gid", "TRINA.SH_DOC_APPROVED")
        //   .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT").set("remark",remark).set("cus_audit_user",user).set("cus_audit_date",nowdate).set("doc_audit_user",user).set("doc_audit_date",nowdate).update()
        //   $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
        //   .set("user_defined4_icon_gid", "TRINA.SH_DOC_APPROVED")
        //   .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT").set("remark",remark).set("cus_audit_user",user).set("cus_audit_date",nowdate).set("doc_audit_user",user).set("doc_audit_date",nowdate).update()
        // }else {
        //不跳过单证
        $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
            .set("user_defined4_icon_gid", "TRINA.SH_CUS_APPROVED")
            .set("user_defined6_icon_gid", "TRINA.DOC_AUDIT").set("remark",remark).set("cus_audit_user",user).set("cus_audit_date",nowdate).update()
        $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
            .set("user_defined4_icon_gid", "TRINA.SH_CUS_APPROVED")
            .set("user_defined6_icon_gid", "TRINA.DOC_AUDIT").set("remark",remark).set("cus_audit_user",user).set("cus_audit_date",nowdate).update()
        // }
        //add 20210827 插入审批历史记录 by zm
        if (i == 0){
          gid_union_doc = rows[i].shipment_gid
        }else {
          gid_union_doc  = gid_union_doc + ',' + rows[i].shipment_gid
        }
      }
    }else {
      //驳回
      //2021-04-22 gaoyang 关务驳回，更新下一个处理人字段 备注不能为空
      if (aux.Remark == null || aux.Remark == '' || aux.Remark == undefined) {
        throw '驳回时，请填写备注'
      }
      if (aux.reject == null || aux.reject == '' || aux.reject == undefined) {
        throw '驳回时，请选择驳回对象'
      }
      $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_CUS_REJECT").set("user_defined6_icon_gid", aux.reject).set("remark",remark).set("cus_audit_user",user).set("cus_audit_date",nowdate).update()
      $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_CUS_REJECT").set("user_defined6_icon_gid", aux.reject).set("remark",remark).set("cus_audit_user",user).set("cus_audit_date",nowdate).update()
      //add 20210827 插入审批历史记录 by zm
      if (i == 0){
        gid_reject_cus = rows[i].shipment_gid
      }else {
        gid_reject_cus  = gid_reject_cus + ',' + rows[i].shipment_gid
      }
    }
  }
  //add 20210827 插入审批历史记录 by zm
  if (gid_union_doc!= '') {
    shipapprovehis($,gid_union_doc,nowdate,user,remark,'单证','',"SH_CUS_APPROVED","TRINA.DOC_AUDIT");
  }
  if (gid_union_fin1!= '') {
    shipapprovehis($,gid_union_fin1,nowdate,user,remark,'一级财务','',"SH_CUS_APPROVED","TRINA.FIN1_AUDIT");
  }
  if (gid_reject_cus!= '') {
    shipapprovehis($,gid_reject_cus,nowdate,user,remark,aux.reject,'',"SH_CUS_REJECT",aux.reject);
  }
  var msg = ''
  if (status != 1 || status == 0) {
    //2021-05-08 gaoyang 关务驳回时发送邮件通知给被驳回人
    msg = rejectSendEmail($,rows,aux.reject,"关务");
  }
  if (msg != '') {
    response.message = "账号：[" + msg + "]未维护邮箱信息，无法发送驳回提醒邮件"
  }else {
    response.message = "操作成功"
  }
}

//海外单证审批
actions.doc_audit = function($,namespace,request,response){
  var queryName = namespace;
  var actionData = request.body;
  var rows = actionData.selectedRows;
  var aux = actionData.aux;
  var status = aux.status
  var gid_union_fin1 = '';//add 20210827 插入审批历史记录 by zm
  var gid_reject_doc = '';
  if (!status) {
    throw '请选择Confirm'
  }
  var user = $.userName;
  logmsg("=========aux=========" + aux);
  var sql  = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
  logmsg("============sql++++++"+sql)
  var user_num = $.jdbcTemplate.queryForList(sql);
  // var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
  if(user_num.size()>0){
    var user1  = user_num[0].label
  }
  else {
    var user1 = user
  }
  var nowdate = $.now();
  for(var i =0 ;i<rows.length;i++){
    var remark = aux.Remark
    var shipment_gid  = rows[i].shipment_gid
    // var shipment_remark = $.queryService.select("shipment").eq("shipment_gid", shipment_gid).findAll()
    if(remark != null && remark != ""){
      if(rows[i].remark != null ){
        remark = rows[i].remark+'\n'+user1+":"+remark
      }else {
        remark = user1+":"+remark
      }
    }else {
      if(rows[i].remark != null && rows[i].remark != ""){
        remark = rows[i].remark
      }
    }
    if(status == 1){
      //2021-04-28 gaoyang 海外单证确认，更新下一个处理人--一级财务
      $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_DOC_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT")
          .set("remark",remark).set("doc_audit_user",user).set("doc_audit_date",nowdate).update()
      $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_DOC_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT")
          .set("remark",remark).set("doc_audit_user",user).set("doc_audit_date",nowdate).update()
      //add 20210827 插入审批历史记录 by zm
      if (i == 0){
        gid_union_fin1 = rows[i].shipment_gid
      }else {
        gid_union_fin1  = gid_union_fin1 + ',' + rows[i].shipment_gid
      }
    }else {
      //驳回
      //2021-04-22 gaoyang 单证驳回，更新下一个处理人字段 备注不能为空
      if (aux.Remark == null || aux.Remark == '' || aux.Remark == undefined) {
        throw '驳回时，请填写备注'
      }
      if (aux.reject == null || aux.reject == '' || aux.reject == undefined) {
        throw '驳回时，请选择驳回对象'
      }
      $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_DOC_REJECT")
          .set("user_defined6_icon_gid", aux.reject)
          .set("remark",remark).set("doc_audit_user",user).set("doc_audit_date",nowdate).update()
      $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_DOC_REJECT")
          .set("user_defined6_icon_gid", aux.reject)
          .set("remark",remark).set("doc_audit_user",user).set("doc_audit_date",nowdate).update()
      //add 20210827 插入审批历史记录 by zm
      if (i == 0){
        gid_reject_doc = rows[i].shipment_gid
      }else {
        gid_reject_doc  = gid_reject_doc + ',' + rows[i].shipment_gid
      }
    }
  }
  //add 20210827 插入审批历史记录 by zm
  if (gid_union_fin1 != '') {
    shipapprovehis($,gid_union_fin1,nowdate,user,remark,'一级财务','',"SH_DOC_APPROVED","TRINA.FIN1_AUDIT");
  }
  if (gid_reject_doc != '') {
    shipapprovehis($,gid_reject_doc,nowdate,user,remark,aux.reject,'',"SH_DOC_REJECT",aux.reject);
  }
  var msg = ''
  if (status != 1 || status == 0) {
    //2021-05-08 gaoyang 单证驳回时发送邮件通知给被驳回人
    msg = rejectSendEmail($,rows,aux.reject,"单证");
  }
  if (msg != '') {
    response.message = "账号：[" + msg + "]未维护邮箱信息，无法发送驳回提醒邮件"
  }else {
    response.message = "操作成功"
  }
}

common.sendRejectShipmentMail = function(title, content, emailList, emailCopyList, filesList, code){
  //发送邮件
  messageEmailService.send(title, content, emailList, emailCopyList, filesList, code);
}

function rejectSendEmail($,rows,reject,examine) {//被驳回数据，驳回阶段，当前处理阶段
  var rejectUser = rejectUsers(reject)
  //驳回时，对结算单根据被驳回人分组，并发送提醒邮件
  //1、分组
  var group_by_rejected = common.hashMap();
  for (var j = 0; j < rows.length; j++) {
    if (!group_by_rejected[rows[j].get(rejectUser)]) {
      var list = common.arrayList();
      list.add(rows[j]);
      group_by_rejected[rows[j].get(rejectUser)] = list;
    }else {
      group_by_rejected[rows[j].get(rejectUser)].add(rows[j])
    }
  }
  logmsg("=========group_by_rejected=========" + group_by_rejected);
  var msg = '';
  //2、遍历group_by_rejected分别给被驳回人发送邮件;
  for (var key in group_by_rejected) {
    var null_flag = false;
    //2.1遍历，获取运单号
    logmsg("=========key=========" + key);
    var list1 = group_by_rejected.get(key)
    var title="结算单审核"+ examine +"驳回提醒";
    // var content = "您好！\n\t        您有以下结算单在审核中，被"+ examine +"驳回，请及时处理：\n\t http://otm.trinasolar.com/ \n\t"
    // for (var k = 0; k < list1.length; k++) {
    //   content = content + "            " + list1[k].shipment_xid + "\n\t"
    // }
    var content = "您好！您有以下结算单在审核中，被"+ examine +"驳回，请及时处理(处理地址:http://otm.trinasolar.com/)：\n\t"
    content = content + "<table cellspacing='0' cellpadding='0' border='1px'><tr><th>提单号</th><th>订舱/托书号</th><th>运单号</th><th>PI号</th><th>承运商简称</th><th>目的地</th></tr>"
    for (var k = 0; k < list1.length; k++) {
      content = content + "<tr><td>"+ list1[k].attribute1 +"</td><td>"+ list1[k].attribute12 +"</td><td>"+ list1[k].shipment_xid +"</td><td>"+ list1[k].attribute2 +"</td><td>"+ list1[k].servprov_gid__location_xid +"</td><td>"+ list1[k].dest_location_gid__location_name +"</td></tr>"
    }
    content = content + "</table>"
    content = content + "谢谢！"
    //2.2获取承运商邮箱列表
    var emailList = common.arrayList();//接收邮箱列表
    var emailListSql = "";
    if (reject == 'TRINA.SER_AUDIT') {
      emailListSql = "select * from location where location_xid = '"+ key +"'"
    }else {
      emailListSql = "select * from CONTACT where (contact_xid = 'TRINA-"+ key +"' or contact_xid = '"+ key +"' or contact_gid = '"+ key +"') and email_address is not null";
    }
    logmsg("=========emailListSql=========" + emailListSql);
    var emailListSqlList = $.queryService.jdbcTemplate.queryForList(emailListSql);
    logmsg("=========emailListSqlList=========" + emailListSqlList);
    for (var l = 0; l < emailListSqlList.length; l++) {
      if (reject == 'TRINA.SER_AUDIT') {
        if (emailListSqlList[l].attribute4 == null || emailListSqlList[l].attribute4 == undefined || emailListSqlList[l].attribute4 == "") {
          null_flag = true;
        }else {
          var ser_address_list = emailListSqlList[l].attribute4.toString().split(",");
          logmsg("=========ser_address_list=========" + ser_address_list);
          for (var m = 0; m < ser_address_list.length; m++) {
            emailList.add(ser_address_list[m]);
            // emailList.add(emailListSqlList[l].attribute4);
          }
        }
      }else {
        emailList.add(emailListSqlList[l].email_address);
        if (emailListSqlList[l].email_address == null || emailListSqlList[l].email_address == undefined || emailListSqlList[l].email_address == "") {
          null_flag = true;
        }
      }
    }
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

    var fileName = "被驳回结算单.xls"
    common.sendEmail($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, "", title, content, list1, fileName);
    if (emailListSqlList.size() <= 0 || null_flag) {
      if (msg == '') {
        msg = msg + key
      }else {
        msg = msg + ',' + key
      }
    }
  }
  return msg
}

function rejectUsers(reject) {
  if (reject == 'TRINA.CUS_AUDIT') {//关务
    return 'cus_audit_user'
  }else if (reject == 'TRINA.DOC_AUDIT') {//单证
    return 'doc_audit_user'
  }else if (reject == 'TRINA.FIN1_AUDIT') {//一级财务
    return 'fin1_audit_user'
  }else if (reject == 'TRINA.FIN_AUDIT') {//二级财务
    return 'fin_audit_user'
  }else if (reject == 'TRINA.LOG_AUDIT') {//物流
    return 'log_audit_user'
  }else if (reject == 'TRINA.PUR_AUDIT') {//采购
    return 'pur_audit_user'
  }else if (reject == 'TRINA.SER_AUDIT') {//承运商
    return 'servprov_gid__location_xid'
  }
}

function serApprovedSendMailToLog($,rows){
  logmsg("=========rows=======" + rows)
  logmsg("===========承运商发送邮件============")
  //1、分组
  var group_by_insert_user = common.hashMap();
  for (var j = 0; j < rows.length; j++) {
    if (!group_by_insert_user[rows[j].insert_user]) {
      var list = common.arrayList();
      list.add(rows[j]);
      group_by_insert_user[rows[j].insert_user] = list;
    }else {
      group_by_insert_user[rows[j].insert_user].add(rows[j])
    }
  }
  logmsg("=========group_by_insert_user=========" + group_by_insert_user);
  var msg = '';
  //2、遍历group_by_insert_user分别给创建人发送邮件;
  for (var key in group_by_insert_user) {
    //2.1遍历，获取运单号
    logmsg("=========key=========" + key);
    var list1 = group_by_insert_user.get(key)
    logmsg("=========list1=========" + list1);
    var title="结算单审核物流待审核提醒";

    // var content = "您好！\n\t        您有以下结算单已通过承运商审核，请及时处理：\n\t http://otm.trinasolar.com/ \n\t"
    // for (var k = 0; k < list1.length; k++) {
    //   content = content + "            " + list1[k].shipment_xid + "\n\t"
    // }
    // content = content + "谢谢！"

    var content = "您好！您有以下结算单已通过承运商审核，请及时处理(处理地址:http://otm.trinasolar.com/)：\n\t"
    content = content + "<table cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'><tr><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>提单号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>订舱/托书号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>运单号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>PI号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>承运商简称</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>目的地</th></tr>"
    for (var k = 0; k < list1.length; k++) {
      content = content + "<tr><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list1[k].attribute1 +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list1[k].attribute12 +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list1[k].shipment_xid +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list1[k].attribute2 +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list1[k].servprov_gid__location_xid +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list1[k].dest_location_gid__location_name +"</td></tr>"
    }
    content = content + "</table>"
    content = content + "谢谢！"
    //2.2获取承运商邮箱列表
    var emailList = common.arrayList();//接收邮箱列表
    // var emailListSql = "select * from CONTACT where (contact_xid = 'TRINA-"+ key +"' or contact_xid = '"+ key +"' or contact_gid = '"+ key +"') and email_address is not null";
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
}

function logApprovedSendMailTocus($,rows,user,flag){
  var msg = '';
  var title="结算单审核待审核提醒";
  var fileName = '';

  // var content = "您好！\n\t        您有以下结算单已通过物流审核，请及时处理：\n\t http://otm.trinasolar.com/ \n\t"
  // for (var k = 0; k < rows.length; k++) {
  //   content = content + "            " + rows[k].shipment_xid + "\n\t"
  // }
  // content = content + "谢谢！"

  var content = "您好！您有以下结算单已通过物流审核，请及时处理(处理地址:http://otm.trinasolar.com/)：\n\t"
  content = content + "<table cellspacing='0' cellpadding='0' border='1px'><tr><th>提单号</th><th>订舱/托书号</th><th>运单号</th><th>PI号</th><th>承运商简称</th><th>目的地</th></tr>"
  for (var k = 0; k < rows.length; k++) {
    content = content + "<tr><td>"+ rows[k].attribute1 +"</td><td>"+ rows[k].attribute12 +"</td><td>"+ rows[k].shipment_xid +"</td><td>"+ rows[k].attribute2 +"</td><td>"+ rows[k].servprov_gid__location_xid +"</td><td>"+ rows[k].dest_location_gid__location_name +"</td></tr>"
  }
  content = content + "</table>"
  content = content + "谢谢！"

  var emailList = common.arrayList();//接收邮箱列表
  if (flag == '关务') {
    fileName = "关务待审核结算单.xls"
    var gl_user_cus = $.queryService.select("gl_user_cus").eq("gl_user_gid",$.userName).findAll();
    logmsg("=========gl_user_cus=========" + gl_user_cus);
    if (gl_user_cus.size() > 0) {
      if (gl_user_cus[0].cus_last_name != user) {
        var update_cus_sql = "update tri_gl_user_cus set cus_last_name = '"+ user +"' where gl_user_gid = '"+ $.userName +"'";
        $.queryService.jdbcTemplate.update(update_cus_sql)
      }
    }else {
      var insert_cus_map = common.hashMap();
      insert_cus_map.put("gl_user_gid",$.userName);
      insert_cus_map.put("cus_last_name",user);
      $.queryService.insert("gl_user_cus",insert_cus_map);
    }
    var emailListSql = "select * from CONTACT where last_name = '"+ user +"' and email_address is not null";
    logmsg("=========emailListSql=========" + emailListSql);
    var emailListSqlList = $.queryService.jdbcTemplate.queryForList(emailListSql);
    logmsg("=========emailListSqlList=========" + emailListSqlList);
    for (var l = 0; l < emailListSqlList.length; l++) {
      emailList.add(emailListSqlList[l].email_address);
    }
  }else if (flag == '单证') {
    fileName = "单证待审核结算单.xls"
    // var emailListSql = "select * from CONTACT where last_name = '单证组' and email_address is not null";
    // var emailListSqlList = $.queryService.jdbcTemplate.queryForList(emailListSql);
    // 2021-08-12 gaoyang 单证审核人邮箱，基础数据维护中取
    var emailListSql = "select id,sou1,sou2,des from tri_basemodel where query_type = 'doc_email'";
    var emailListSqlList = $.queryService.jdbcTemplate.queryForList(emailListSql);
    logmsg("=========emailListSqlList=========" + emailListSqlList);
    for (var l = 0; l < emailListSqlList.length; l++) {
      emailList.add(emailListSqlList[l].email_address);
    }
  }
  logmsg("=========emailList=========" + emailList);
  //2.3其他-抄送列表、附件列表
  var emailCopyList = common.arrayList();//抄送邮箱列表

  // var filesList = common.arrayList();//附件列表
  // var file_return = common.ducExcelReturnCode($,rows);//生成excel文件
  // var document = new Document(file_return.filename,file_return.outstream.toByteArray(), "application/vnd.ms-excel");
  // var code1 = $.documentService.save(document)
  // filesList.add(code1);
  // var code = "examineEmailMassage";//邮件配置code
  // common.sendRejectShipmentMail(title, content, emailList, emailCopyList, filesList, code);

  common.sendEmail($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, "", title, content, rows, fileName);

  if (emailListSqlList.size() <= 0) {
    msg = user
  }
  return msg
}

/*
  2022-05-16 gaoyang 新增国内业务结算抬头更改为海南天合方法
  参数：
    row:                  处理的结算单数据;
    invoicing_quota:      海南月度开票额度;
    used_quota:           海南月度已用额度;
    new_hainan_inv_id:    海南月度记录id;
    addition_proportions:  加成比例;
*/
// function settlementToHainan($,row,invoicing_quota,used_quota,new_hainan_inv_id,addition_proportions,erp_id) {
//   var map = common.hashMap();
//   // 1、根据抬头，查询加成比例，按照加成比例算出最终金额；
//   logmsg("========erp_id=========" + erp_id)
//   logmsg("========addition_proportions=========" + addition_proportions)
//   logmsg("========addition_proportions[erp_id]=========" + addition_proportions[erp_id])
//   logmsg("========addition_proportions[erp_id.toString()]=========" + addition_proportions[erp_id.toString()])
//   var addition_proportion = isNullOrEmpAdu(addition_proportions[erp_id.toString()]) ? (isNullOrEmpAdu(addition_proportions[erp_id]) ? 1 : addition_proportions[erp_id]) : addition_proportions[erp_id.toString()]; //加成比例
//   logmsg("========addition_proportion=========" + addition_proportion)
//   // var addition_proportion = 0;
//   logmsg("========row=========" + row)
//   var cost_old = row.total_actual_cost;
//   var cost_new = cost_old * addition_proportion;
//   var new_used_quota = used_quota + cost_new;
//   // 2、判断[当前已用额度+最终金额]是否超出额度，是则退出方法，否则进入下一步(返回空值)；
//   if (new_used_quota > invoicing_quota) {
//     map.put("msg","本单超过额度"+row.shipment_no);
//     return map;
//   }else {
//     // 3、更新最新已用额度；
//     var hainan_update_sql = "update tri_hainan_invoicing_quota set used_quota = " + new_used_quota + " where id = " + new_hainan_inv_id;
//     logmsg("========hainan_update_sql=========" + hainan_update_sql)
//     $.queryService.jdbcTemplate.update(hainan_update_sql)
//
//     // 4、返回海南天合抬头、最终金额、原金额、最新已用额度；
//     map.put("hainan1","TIL(HN)"); //结算公司
//     map.put("hainan2","BOV99"); //结算公司ERPID
//     map.put("hainan3",7665); //结算公司ERPID
//     map.put("new_used_quota",new_used_quota); //最新已用额度
//     map.put("cost_old",cost_old); //原金额
//     map.put("cost_new",cost_new); //最终金额
//     map.put("addition_proportion",addition_proportion); //加成比例
//     return map;
//   }
// }

function isNullOrEmpAdu(data) {
  if (data == null || data == undefined || data == '') {
    return true;
  }else {
    return false;
  }
}

//一级财务审批-2023-05-16 gaoyang 海南天合逻辑调整
actions.fin1_audit = function($,namespace,request,response){
  // logmsg("-------------------------wmstms_action start");
  var check_map1 = common.hashMap();	//预算号新逻辑查询map(结算公司+成本中心)
  var check_map2 = common.hashMap();	//预算号原逻辑查询map(结算公司+S0505/组件料件)
  var queryName = namespace;
  var actionData = request.body;
  var aux = actionData.aux;
  logmsg("============aux============"+aux)
  var status = aux.status
  if (!status) {
    throw '请选择Confirm'
  }
  var rows =actionData.selectedRows;
  var user = $.userName;
  var sql  = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
  logmsg("============sql++++++"+sql)
  var user_num = $.jdbcTemplate.queryForList(sql);
  var gid_union_pur = '';//add 20210827 插入审批历史记录 by zm
  var gid_reject_fin1 = '';
  // var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
  if(user_num.size()>0){
    var user1  = user_num[0].label
  }
  else {
    var user1 = user
  }
  var nowdate = $.now();

  //2022-05 gaoyang 查询海南天合开票额度和修改抬头
  if (queryName == 'shipment_with_costCnQuery' || queryName == 'shipment_with_costCnQuery_log' || queryName == 'shipment_costCnQuery_op' || queryName == 'shipment_with_cost_cnViewQuery'){
    //国内
    var hainan_msg = "";
    // 开票额度
    var now_date = new Date();  //日期
    var select_date = now_date.getFullYear() + '-' + common.getMonthToMon(now_date.getMonth());

    // I、查询海南天合结算公司基础数据及对应的erpid、预算号基础数据--按照优先级排序；
    var hn_ac_set = $.queryService.select("basemodel").eq("query_type","HAINAN_AC_SET").orderBy("sou1","ASC").findAll();
    if (hn_ac_set.length <= 0) {
      throw '未维护基础数据-海南天合结算公司[HAINAN_AC_SET],请联系IT人员处理';
    }else {
      // II、查询每个海南天合结算公司-对应的-当月月度开票额度表记录(有则获取，无则新增)--记录月开票额度、已用额度、记录表id；
      for (var i = 0; i < hn_ac_set.length; i++) {
        // 有一条，则记录
        var hainan_invoicing_quota = $.queryService.select("hainan_invoicing_quota").eq("year_month",select_date).eq("attribute1",hn_ac_set[i].des).findAll();
        if (hainan_invoicing_quota.size() == 1) {
          hn_ac_set[i].put("invoicing_quota",hainan_invoicing_quota[0].invoicing_quota);
          hn_ac_set[i].put("used_quota",isNullOrEmpAdu(hainan_invoicing_quota[0].used_quota) ? 0 : hainan_invoicing_quota[0].used_quota);
          hn_ac_set[i].put("new_hainan_inv_id",hainan_invoicing_quota[0].id);
        }else if (hainan_invoicing_quota.size() <= 0) {
          // 无数据，则新增
          var hainan_basequery = $.queryService.select("basequery").eq("query_type","HAINAN_INVOICING_QUOTA").eq("sou1",hn_ac_set[i].des).findAll();
          logmsg("============hainan_basequery============"+hainan_basequery);
          if (hainan_basequery.size() > 0) {
            var hn_clear = hainan_basequery[0].sou1;  //海南天合结算公司
            var invoicing_quota = parseFloat(hainan_basequery[0].des);  //月额度
            var used_quota = 0; //已用额度

            var hainan_nextvalSql = "select SEQ_HAINAN_INV_ID.NEXTVAL nextval from dual"
            var hainan_nextvalList = $.getQueryService().getJdbcTemplate().queryForList(hainan_nextvalSql)
            var new_hainan_inv_id = hainan_nextvalList.get(0).get("nextval")
            var insert_hainan_quota_sql = "INSERT INTO TRI_HAINAN_INVOICING_QUOTA (ID, YEAR_MONTH, INVOICING_QUOTA, USED_QUOTA, ATTRIBUTE1, INSERT_DATE )VALUES( "+ new_hainan_inv_id +", '"+ select_date +"', "+ invoicing_quota +", "+ used_quota +",'"+ hn_clear +"', SYSDATE-1/3 )"
            logmsg("====insert_hainan_quota_sql====" + insert_hainan_quota_sql);
            $.queryService.jdbcTemplate.update(insert_hainan_quota_sql);
            hn_ac_set[i].put("invoicing_quota",invoicing_quota);
            hn_ac_set[i].put("used_quota",0);
            hn_ac_set[i].put("new_hainan_inv_id",new_hainan_inv_id);
          }else {
            // 未维护海南每月开票额度信息
          }
        }else {
          hainan_msg = "出错，[" + select_date + "]维护了多条海南天合的月度开票额度信息"
          logmsg("==================" + hainan_msg);
        }

        //需要修改的销售区域
        var hainan_settlement_heads = $.queryService.select("basequery").eq("query_type","SETTLEMENT_TO_HAINAN").eq("sou1",hn_ac_set[i].des).isNull("is_active").findAll();
        logmsg("============hainan_settlement_heads============"+hainan_settlement_heads)

        //需要修改的结算公司
        var hainan_clear_company_heads = $.queryService.select("basequery").eq("query_type","CLEAR_COMPANY_TO_HAINAN").eq("sou1",hn_ac_set[i].des).findAll();
        logmsg("============hainan_clear_company_heads============"+hainan_clear_company_heads)
        hn_ac_set[i].put("hainan_settlement_heads",hainan_settlement_heads);
        hn_ac_set[i].put("hainan_clear_company_heads",hainan_clear_company_heads);
      }
    }
    logmsg("============hn_ac_set============"+hn_ac_set)
    // logmsg("============invoicing_quota============"+invoicing_quota)
    // logmsg("============used_quota============"+used_quota)
    // logmsg("============new_hainan_inv_id============"+new_hainan_inv_id)

    //加成比例
    // var erp_addition_proportions_sql = "select * from CUX3_OTM_FRT_RATE_V@otm_TO_erp";
    var erp_addition_proportions_sql = "select * from tri_frt_rate";
    var erp_addition_proportions = $.queryService.jdbcTemplate.queryForList(erp_addition_proportions_sql);
    var addition_proportions = common.hashMap();
    for (var erpi = 0; erpi < erp_addition_proportions.length; erpi++) {
      if (!addition_proportions[erp_addition_proportions[erpi].org_id]) {
        addition_proportions[erp_addition_proportions[erpi].org_id] = erp_addition_proportions[erpi].frt_rate
      }
    }
    logmsg("============erp_addition_proportions============"+erp_addition_proportions)
    logmsg("============addition_proportions============"+addition_proportions)
  }

  for(var i=0;i<rows.length;i++){
    var remark = aux.Remark
    var shipment_gid  = rows[i].shipment_gid
    // var shipment_remark = $.queryService.select("shipment").eq("shipment_gid", shipment_gid).findAll()
    if(remark != null && remark != ""){
      if(rows[i].remark != null && rows[i].remark != ""){
        remark = rows[i].remark+'\n'+user1+":"+remark
      }
      else {
        remark = user1+":"+remark
      }
    }
    else {
      if(rows[i].remark != null && rows[i].remark != ""){
        remark = rows[i].remark
      }
    }
    if(status == 1){
      //2021-04-28 gaoyang 新增校验[成本中心，预算号，明细的ERP类别，会计科目]
      var attribute4 = rows[i].attribute4;
      var budget_id = rows[i].attribute18;
      // 2023-06-14 gaoyang 物流审批通过时，更新预算号--一级财务检查物流是否成功更新，否则再次查询基础数据
      if (_isNullOrEmpty(budget_id)) {
        var return_map = common.getBudgetId($,rows[i].attribute3,rows[i].attribute4,rows[i].parcel_zone,check_map1,check_map2)
        check_map1 = return_map.check_map1;
        check_map2 = return_map.check_map2;
        rows[i].attribute18 = return_map.budget_id;
        budget_id = return_map.budget_id;
      };
      var shipment_costQuery = $.queryService.select("shipment_costQuery").eq("shipment_gid",rows[i].shipment_gid).findAll();
      logmsg("============shipment_costQuery============"+shipment_costQuery)
      //校验成本中心和预算号
      if (attribute4 == null || attribute4 == '' || attribute4 == undefined) {
        throw "运单：【" + rows[i].shipment_gid + "】成本中心不能为空"
      }
      if (budget_id == null || budget_id == '' || budget_id == undefined) {
        throw "运单：【" + rows[i].shipment_gid + "】预算号不能为空"
      }
      for (var j = 0; j < shipment_costQuery.length; j++) {
        if (shipment_costQuery[j].accessorial == null || shipment_costQuery[j].accessorial == '' || shipment_costQuery[j].accessorial == undefined) {
          throw "运单：【" + rows[i].shipment_gid + "】的明细的会计科目不能为空"
        }
        if (shipment_costQuery[j].erp_type1 == null || shipment_costQuery[j].erp_type1 == '' || shipment_costQuery[j].erp_type1 == undefined) {
          throw "运单：【" + rows[i].shipment_gid + "】的明细的ERP类别不能为空"
        }
      }
      //2021-04-22 gaoyang 一级财务确认，更新下一个处理人字段
      var clear_company = rows[i].attribute3
      if (clear_company =='TCZ[N]'){
        clear_company = "TCZ"
      }
      if(clear_company =='TST[N]'){
        clear_company = "TST"
      }
      var check_num_list = $.jdbcTemplate.queryForList("select count(1) num from tri_erp_id where code='" + clear_company + "'")
      //2021-09-29 gaoyang 一级财务确认，更新内部结算公司代码
      var attribute3_inner = rows[i].attribute3_inner;
      var check_num_list_inner = common.arrayList();
      if (attribute3_inner != null && attribute3_inner != undefined && attribute3_inner != '') {
        check_num_list_inner = $.jdbcTemplate.queryForList("select id from tri_erp_id where code='" + attribute3_inner + "'")
        logmsg("=====check_num_list_inner=====" + check_num_list_inner)
      }
      if(check_num_list[0].num > 0){
        var erp_id_list = $.jdbcTemplate.queryForList("select id from tri_erp_id where code='"+clear_company+"'")
        logmsg("===="+"select id from tri_erp_id where code='"+clear_company+"'"+"=====")
        var erp_id = erp_id_list[0].id
        logmsg("======="+erp_id+"======")
        if (rows[i].inco_term_gid == 'FOB' && rows[i].attribute_number5 == 1) {
          //如果是FOB陆运业务，则更新shipment_cost的内部结算公司代码
          var update_shipment_cost_sql = "update shipment_cost sc set sc.internal_erpid = (select id from tri_erp_id where code = sc.clearing_company_internal), sc.user_defined4_icon_gid='TRINA.SH_FIN1_APPROVED', sc.user_defined6_icon_gid = 'TRINA.PUR_AUDIT', sc.remark = '"+ remark +"', sc.fin1_audit_user = '"+ user +"', sc.fin1_audit_date = sysdate - 1/3 where sc.shipment_gid = '"+ shipment_gid +"'"
          logmsg("=====update_shipment_cost_sql=====" + update_shipment_cost_sql)
          $.queryService.jdbcTemplate.update(update_shipment_cost_sql)
        }else {
          $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
              .set("user_defined4_icon_gid", "TRINA.SH_FIN1_APPROVED")
              .set("user_defined6_icon_gid", "TRINA.PUR_AUDIT")
              .set("remark",remark)
              .set("fin1_audit_user",user)
              .set("fin1_audit_date",nowdate)
              .update()
        }

        //2022-05 gaoyang 海南天合结算
        var hn_result = common.hashMap();
        var hn_flag = false;
        if (queryName == 'shipment_with_costCnQuery' || queryName == 'shipment_with_costCnQuery_log' || queryName == 'shipment_costCnQuery_op' || queryName == 'shipment_with_cost_cnViewQuery'){
          //国内
          for (var h1 = 0; h1 < hn_ac_set.length; h1++) {
            hn_ac_set[h1].used_quota = parseFloat(hn_ac_set[h1].used_quota.toString());
            hn_ac_set[h1].invoicing_quota = parseFloat(hn_ac_set[h1].invoicing_quota.toString());
            logmsg("============hn_ac_set[h1].used_quota=========="+hn_ac_set[h1].used_quota)
            logmsg("============hn_ac_set[h1].invoicing_quota=========="+hn_ac_set[h1].invoicing_quota)
            if (hn_ac_set[h1].used_quota < hn_ac_set[h1].invoicing_quota) {
              //未超过额度
              var hainan_settlement_heads = hn_ac_set[h1].hainan_settlement_heads;
              var hainan_clear_company_heads = hn_ac_set[h1].hainan_clear_company_heads;
              logmsg("============rows[i].attribute17=========="+rows[i].attribute17)
              if (!isNullOrEmpAdu(rows[i].attribute17)) {
                for (var h2 = 0; h2 < hainan_settlement_heads.length; h2++) {
                  if (rows[i].attribute17.indexOf(hainan_settlement_heads[h2].des) >= 0) {
                    logmsg("============used_quota======3333======"+used_quota)
                    //检查是否为需要修改的销售区域
                    logmsg("============rows[i].attribute17============"+rows[i].attribute17)
                    logmsg("============hainan_settlement_heads[h2].des============"+hainan_settlement_heads[h2].des)
                    for (var h3 = 0; h3 < hainan_clear_company_heads.length; h3++) {
                      //检查是否为需要修改的结算公司
                      if (rows[i].attribute3.indexOf(hainan_clear_company_heads[h3].des) >= 0) {
                        hn_flag = true;
                        hn_result = settlementToHainan($,rows[i],erp_id,addition_proportions,hn_ac_set[h1]);
                        logmsg("============hn_result============"+hn_result)
                        if (!isNullOrEmpAdu(hn_result.new_used_quota)) {
                          hn_ac_set[h1].used_quota = hn_result.new_used_quota
                        }
                        break;
                      }
                    }
                    break;
                  }
                }
              }
              if (isNullOrEmpAdu(hn_result.msg) && hn_flag) {
                break;
              }
            }
          }
        }

        if (check_num_list_inner.size() > 0) {
          if ((queryName == 'shipment_with_costCnQuery' || queryName == 'shipment_with_costCnQuery_log' || queryName == 'shipment_costCnQuery_op' || queryName == 'shipment_with_cost_cnViewQuery') && isNullOrEmpAdu(hn_result.msg) && hn_flag){
            $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
                .set("user_defined4_icon_gid", "TRINA.SH_FIN1_APPROVED")
                .set("user_defined6_icon_gid", "TRINA.PUR_AUDIT")
                .set("remark",remark)
                .set("fin1_audit_user",user)
                .set("fin1_audit_date",nowdate)
                .set("attribute_number9",erp_id)
                .set("hainan_attribute1",hn_result.hainan1) //海南结算公司
                .set("hainan_attribute2",hn_result.hainan2) //预算号
                .set("hainan_attribute_number1",hn_result.cost_new) //新费用
                .set("hainan_attribute_number2",hn_result.cost_old) //原费用
                .set("hainan_attribute_number3",hn_result.new_hainan_inv_id)  //额度记录表id
                .set("hainan_attribute_number4",hn_result.hainan3)  //ERPID
                .set("hainan_attribute_number5",hn_result.cost_new)  //占用额度
                .set("hainan_attribute_number6",1)  //正向汇率
                .set("hainan_attribute_number7",1)  //反向汇率
                .set("hainan_attribute_number8",hn_result.addition_proportion)  //加成比例
                .set("attribute3_inner_erpid",check_num_list_inner[0].id)
                .set("attribute18",budget_id) //预算号
                .update();

            //插入海南天合明细记录表
            var insert_hainanhw_sql = "INSERT INTO tri_hainan_hw_quota (ID, SHIPMENT_GID, HAINAN_QUOTA_ID, USED_QUOTA, INSERT_DATE) (SELECT SEQ_HAINAN_HW_ID.NEXTVAL, '"+ shipment_gid +"', "+ hn_result.new_hainan_inv_id +", "+ hn_result.cost_new +", SYSDATE -1/3 FROM DUAL)";
            logmsg("======insert_hainanhw_sql1======" + insert_hainanhw_sql);
            $.queryService.jdbcTemplate.update(insert_hainanhw_sql);
          }else {
            $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
                .set("user_defined4_icon_gid", "TRINA.SH_FIN1_APPROVED")
                .set("user_defined6_icon_gid", "TRINA.PUR_AUDIT")
                .set("remark",remark)
                .set("fin1_audit_user",user)
                .set("fin1_audit_date",nowdate)
                .set("attribute_number9",erp_id)
                .set("attribute3_inner_erpid",check_num_list_inner[0].id)
                .set("attribute18",budget_id) //预算号
                .update()
          }
        }else {
          if ((queryName == 'shipment_with_costCnQuery' || queryName == 'shipment_with_costCnQuery_log' || queryName == 'shipment_costCnQuery_op' || queryName == 'shipment_with_cost_cnViewQuery') && isNullOrEmpAdu(hn_result.msg) && hn_flag){
            $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
                .set("user_defined4_icon_gid", "TRINA.SH_FIN1_APPROVED")
                .set("user_defined6_icon_gid", "TRINA.PUR_AUDIT")
                .set("remark",remark)
                .set("fin1_audit_user",user)
                .set("fin1_audit_date",nowdate)
                .set("attribute_number9",erp_id)
                .set("hainan_attribute1",hn_result.hainan1) //海南结算公司
                .set("hainan_attribute2",hn_result.hainan2) //预算号
                .set("hainan_attribute_number1",hn_result.cost_new) //新费用
                .set("hainan_attribute_number2",hn_result.cost_old) //原费用
                .set("hainan_attribute_number3",hn_result.new_hainan_inv_id)  //额度记录表id
                .set("hainan_attribute_number4",hn_result.hainan3)  //ERPID
                .set("hainan_attribute_number5",hn_result.cost_new)  //占用额度
                .set("hainan_attribute_number6",1)  //正向汇率
                .set("hainan_attribute_number7",1)  //反向汇率
                .set("hainan_attribute_number8",hn_result.addition_proportion)  //加成比例
                .set("attribute18",budget_id) //预算号
                .update();

            //插入海南天合明细记录表
            var insert_hainanhw_sql = "INSERT INTO tri_hainan_hw_quota (ID, SHIPMENT_GID, HAINAN_QUOTA_ID, USED_QUOTA, INSERT_DATE) (SELECT SEQ_HAINAN_HW_ID.NEXTVAL, '"+ shipment_gid +"', "+ hn_result.new_hainan_inv_id +", "+ hn_result.cost_new +", SYSDATE -1/3 FROM DUAL)";
            logmsg("======insert_hainanhw_sql2======" + insert_hainanhw_sql);
            $.queryService.jdbcTemplate.update(insert_hainanhw_sql);
          }else {
            $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
                .set("user_defined4_icon_gid", "TRINA.SH_FIN1_APPROVED")
                .set("user_defined6_icon_gid", "TRINA.PUR_AUDIT")
                .set("remark",remark)
                .set("fin1_audit_user",user)
                .set("fin1_audit_date",nowdate)
                .set("attribute_number9",erp_id)
                .set("attribute18",budget_id) //预算号
                .update()
          }
        }
        //add 20210827 插入审批历史记录 by zm
        if (i == 0){
          gid_union_pur = rows[i].shipment_gid
        }else {
          gid_union_pur  = gid_union_pur + ',' + rows[i].shipment_gid
        }
      }else{
        throw("结算公司"+clear_company+"找不到对应的ERP ID ，请联系IT人员")
      }
    }else{
      //2021-04-22 gaoyang 一级财务驳回，更新下一个处理人字段 备注不能为空
      if (aux.Remark == null || aux.Remark == '' || aux.Remark == undefined) {
        throw '驳回时，请填写备注'
      }
      if (aux.reject == null || aux.reject == '' || aux.reject == undefined) {
        throw '驳回时，请选择驳回对象'
      }
      $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_REJECT")
          .set("user_defined6_icon_gid", aux.reject).set("remark",remark).set("fin1_audit_user",user).set("fin1_audit_date",nowdate).update()
      $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_REJECT")
          .set("user_defined6_icon_gid", aux.reject).set("remark",remark).set("fin1_audit_user",user).set("fin1_audit_date",nowdate).update()
      //add 20210827 插入审批历史记录 by zm
      if (i == 0){
        gid_reject_fin1 = rows[i].shipment_gid
      }else {
        gid_reject_fin1  = gid_reject_fin1 + ',' + rows[i].shipment_gid
      }
    }
  }
  //add 20210827 插入审批历史记录 by zm
  if (gid_union_pur != '')  {
    shipapprovehis($,gid_union_pur,nowdate,user,remark,'采购','',"SH_FIN1_APPROVED","TRINA.PUR_AUDIT");
  }

  if (gid_reject_fin1 != '') {
    shipapprovehis($,gid_reject_fin1,nowdate,user,remark,aux.reject,'',"SH_FIN1_REJECT",aux.reject);
  }
  var msg = ''
  if (status != 1 || status == 0) {
    //2021-05-08 gaoyang 一级财务驳回时发送邮件通知给被驳回人
    msg = rejectSendEmail($,rows,aux.reject,"财务");
  }
  if (msg != '') {
    response.message = "账号：[" + msg + "]未维护邮箱信息，无法发送驳回提醒邮件"
  }else {
    response.message = "操作成功"
  }
}

// 2023-05-16 gaoyang 海南天合需求变更function
/*
  参数：
    row:                  处理的结算单数据;
    invoicing_quota:      海南月度开票额度;
    used_quota:           海南月度已用额度;
    new_hainan_inv_id:    海南月度记录id;
    addition_proportions:  加成比例;
*/
function settlementToHainan($,row,erp_id,addition_proportions,hn_ac_set_map) {
  var map = common.hashMap();
  var invoicing_quota = hn_ac_set_map.invoicing_quota
  var used_quota = hn_ac_set_map.used_quota
  var new_hainan_inv_id = hn_ac_set_map.new_hainan_inv_id
  // 1、根据抬头，查询加成比例，按照加成比例算出最终金额；
  logmsg("========hn_ac_set_map=========" + hn_ac_set_map)
  logmsg("========erp_id=========" + erp_id)
  logmsg("========addition_proportions=========" + addition_proportions)
  logmsg("========addition_proportions[erp_id]=========" + addition_proportions[erp_id])
  logmsg("========addition_proportions[erp_id.toString()]=========" + addition_proportions[erp_id.toString()])
  var addition_proportion = isNullOrEmpAdu(addition_proportions[erp_id.toString()]) ? (isNullOrEmpAdu(addition_proportions[erp_id]) ? 1 : addition_proportions[erp_id]) : addition_proportions[erp_id.toString()]; //加成比例
  logmsg("========addition_proportion=========" + addition_proportion)
  // var addition_proportion = 0;
  logmsg("========row=========" + row)
  var cost_old = row.total_actual_cost;
  var cost_new = cost_old * addition_proportion;
  var new_used_quota = used_quota + cost_new;
  // 2、判断[当前已用额度+最终金额]是否超出额度，是则退出方法，否则进入下一步(返回空值)；
  if (new_used_quota > invoicing_quota) {
    map.put("msg","本单超过额度"+row.shipment_xid);
    return map;
  }else {
    // 3、更新最新已用额度；
    var hainan_update_sql = "update tri_hainan_invoicing_quota set used_quota = " + new_used_quota + " where id = " + new_hainan_inv_id;
    logmsg("========hainan_update_sql=========" + hainan_update_sql)
    $.queryService.jdbcTemplate.update(hainan_update_sql)

    // 4、返回海南天合抬头、最终金额、原金额、最新已用额度；
    // map.put("hainan1","TIL(HN)"); //结算公司
    // map.put("hainan2","BOV99"); //预算号
    // map.put("hainan3",7665); //结算公司ERPID
    map.put("hainan1",hn_ac_set_map.des); //结算公司
    map.put("hainan2",hn_ac_set_map.sou3); //预算号
    map.put("hainan3",hn_ac_set_map.sou2); //结算公司ERPID
    map.put("new_used_quota",new_used_quota); //最新已用额度
    map.put("cost_old",cost_old); //原金额
    map.put("cost_new",cost_new); //最终金额
    map.put("addition_proportion",addition_proportion); //加成比例
    map.put("new_hainan_inv_id",hn_ac_set_map.new_hainan_inv_id);
    return map;
  }
}

common.getBudgetId = function ($,attribute3,attribute4,parcel_zone,check_map1,check_map2) {
// function getBudgetId($,attribute3,attribute4,parcel_zone,check_map1,check_map2){
  logmsg("========getBudgetId=========")
  var return_map = common.hashMap();
  var key = attribute3 + attribute4
  logmsg("========attribute3=========" + attribute3)
  logmsg("========attribute4=========" + attribute4)
  logmsg("========parcel_zone=========" + parcel_zone)
  var budget_id = '';
  if (common.isNullOrEmpty(check_map1.get(key))){
    var list = $.queryService.select("basemodel").eq("query_type","ERP_CO_TO_BUDGET_NO").eq("sou1",attribute3).eq("sou2",attribute4).findAll();
    if(list.length > 0){
      budget_id = list[0].des;
      check_map1.put(key,budget_id)
    }else{
      //根据S0505--check_map1已查询，进入此步骤时，理论上查不到，则预算号置为空字符换
      if(attribute4 != 'S0505'){
        //根据组件料件查询
        var parcel_zone_type = parcel_zone.substring(2);
        key = attribute3 + parcel_zone_type;
        if(common.isNullOrEmpty(check_map2.get(key))){
          var list = $.queryService.select("basemodel").eq("query_type","ERP_CO_TO_BUDGET_NO").eq("sou1",attribute3).eq("sou2",parcel_zone_type).findAll();
          if(list.length > 0){
            budget_id = list[0].des;
            check_map2.put(key,budget_id)
          }else{
            //查不到数据
          }
        }else{
          budget_id = check_map2.get(key);
        }
      }
    }
  }else{
    budget_id = check_map1.get(key);
  }
  // 返回信息
  return_map.put("check_map1",check_map1);
  return_map.put("check_map2",check_map2);
  return_map.put("budget_id",budget_id);
  logmsg("========return_map=========" + return_map)
  return return_map;
}
