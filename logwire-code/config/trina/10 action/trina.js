function logmsg(msg) {
  common.getLogger("packing_slip.js").info(msg);
}
common.packing_slip = function (datas, aux) {
  //删除lot_no为空的空行
   // var taskContext = $.newTaskContext("checkbook_hand_js");
   //  $.task(taskContext,"1111111");
  var lot_no_all = "action";
  var lot_no_chongfu = ""
  logmsg("========datas[0]========"+datas[0].length)
  logmsg("========datas[12]========"+datas[0].get(12))
  for(var i=0 ;i<datas[0].length;i++){
    if(datas[0].get(i)=="Lot No."){
      var x = i
      logmsg("=================x============"+x)
        break;
    }
  }
  for(var i=1; i<datas.length;i++){
    if(datas[i].get(x)==null || datas[i].get(x)==""){
      // logmsg("============i-=="+i)
       datas.remove(i);
       i=i-1;
    }
  else{
    //有重复数据加标识到lot_no上
    var num = lot_no_all.indexOf(datas[i].get(x))
    if(num == -1){
      var lot_no_all = datas[i].get(x)+"--"+lot_no_all
    }
    else {
      datas[i].set(x,datas[i].get(x)+",");
    }
    }
  }
  }

  common.tri_tempemail_sender = function ($, datas, aux) {
    logmsg("--aux---"+aux)
    var email_sender = aux.get("email_sender").substring(aux.get("email_sender").indexOf("<")+1,aux.get("email_sender").indexOf(">"));//email_sender=朱继强 Kaka<kaka.zhu@greaconsulting.com>
    logmsg("-----email_sender------"+email_sender)
    var email_sender_map = common.hashMap();
    email_sender_map.put("email_sender",email_sender);
    $.queryService.insert("tempemail",email_sender_map);
  }

  actions.packing_slip_action = function($,namespace,request,respones){
  // logmsg("-------------------------dhlmt_file_save_action start");
  // logmsg("-------------------------request start:"+request.body.selectedRows[0]);
   logmsg("-------------------------packing_slip_action start:");
  var selectedRows = request.body.selectedRows
    // logmsg("-------------------------code:"+code);
    // logmsg("-------------------------filename:"+filename);
  //先检测附件中有无重复资料
  var lot_no_cf = ","//重复
  var lot_no_c = "," //command
  var lot_no_i ="," //insert
  var lot_no_u ="," //update
  var emailData = common.arrayList();
  var lii = {}  //装发邮件数据
  for(var i=0 ;i<selectedRows.length ;i++){
    //重复
    var lot_no = selectedRows[i].header.lot_no
    var num = lot_no.indexOf(",")
    if(num > 0){
       lot_no_cf = lot_no+","+lot_no_cf
    }
    //command
    if(selectedRows[i].header.command !=null &&  selectedRows[i].header.command !="" ){
    var command = selectedRows[i].header.command.toUpperCase()
    }
    else {
      var command= null
    }
    if(command != "D" && command != "U" && command != null){
       lot_no_c = lot_no+","+lot_no_c
    }
    //insert
    if(command==null){
     var lot_no_num = $.queryService.select("packing_slipmodel").eq("lot_no", lot_no).findAll();
     if(lot_no_num.size()>0){
        lot_no_i = lot_no+","+lot_no_i
     }
    }
    //update
    if(command=="U"){
     var lot_no_num = $.queryService.select("packing_slipmodel").eq("lot_no", lot_no).findAll();
     if(lot_no_num.size()==0){
        lot_no_u = lot_no+","+lot_no_u
     }
    }
  }
//如果有一项满足就发邮件
logmsg("-----lot_no_cf-----"+lot_no_cf)
logmsg("-----lot_no_c-----"+lot_no_c)
logmsg("-----lot_no_i-----"+lot_no_i)
logmsg("-----lot_no_u-----"+lot_no_u)
if (lot_no_cf.length>2 || lot_no_c.length>2 || lot_no_i.length>2|| lot_no_u.length>2){
  lii={
   "lot_no_cf":lot_no_cf.replace(/,/,"")+"在做箱资料中重复出现",
   "lot_no_c":lot_no_c.replace(/,/,"")+"Command不识别",
   "lot_no_i":lot_no_i.replace(/,/,"")+"需要插入的数据已存在",
   "lot_no_u":lot_no_u.replace(/,/,"")+"需要修改的数据不存在"
  }
  emailData.add(lii);
//收件人
var email_sender_data = $.queryService.select("tempemail").findAll()
var email_sender = email_sender_data[0].email_sender
$.getSpringBean("AdapterProtocolService").outputEmail("","trina_email_packing",emailData, email_sender)
//删除发件人临时表
$.queryService.delete("tempemail").execute();
throw "错误已经发送邮箱，只是用来停止操作"
}
for(var i=0 ;i<selectedRows.length ;i++){
  var gw = selectedRows[i].header.gw
  var plandate = selectedRows[i].header.plandate
  var lot_no = selectedRows[i].header.lot_no
  var pkgs = selectedRows[i].header.pkgs
  var mea = selectedRows[i].header.mea
  var gpi_no = selectedRows[i].header.gpi_no
  if(selectedRows[i].header.command !=null &&  selectedRows[i].header.command !="" ){
  var command = selectedRows[i].header.command.toUpperCase()
  }
  else {
    var command= null
  }

  if(command=="D"){
    $.queryService.delete("packing_slipmodel").eq("lot_no", lot_no).execute();
  }
  else if(command=="U"){
    if(gw !=null && gw!=""){
      $.queryService.createUpdate("packing_slipmodel").eq("lot_no", lot_no)
        .set("gw",gw).update()
    }
    if(mea !=null && mea!=""){
      $.queryService.createUpdate("packing_slipmodel").eq("lot_no", lot_no)
        .set("mea",mea).update()
    }
    if(plandate !=null && plandate!=""){
      $.queryService.createUpdate("packing_slipmodel").eq("lot_no", lot_no)
        .set("plandate",plandate).update()
    }
    if(pkgs !=null && pkgs!=""){
      $.queryService.createUpdate("packing_slipmodel").eq("lot_no", lot_no)
        .set("pkgs",pkgs).update()
    }
    if(gpi_no !=null && gpi_no!=""){
      $.queryService.createUpdate("packing_slipmodel").eq("lot_no", lot_no)
        .set("gpi_no",gpi_no).update()
    }
  }
  else if(command==null){
var lot_no_num = $.queryService.select("packing_slipmodel").eq("lot_no", lot_no).findAll();
if(lot_no_num.size()==0){
  var lot_no_map = common.hashMap();
lot_no_map.put("gw",gw);
lot_no_map.put("plandate",plandate);
lot_no_map.put("pkgs",pkgs);
lot_no_map.put("gpi_no",gpi_no);
lot_no_map.put("mea",mea);
lot_no_map.put("lot_no",lot_no);
  $.queryService.insert("packing_slipmodel", lot_no_map);
}
  }
}
}



  httpHandlers.pidataGet = function($, httpRequest, httpResponse) {
    common.getResponseData = function() {
  var ResponseData = Java.type("logwire.web.service.ResponseData");
  var responseData = new ResponseData();
  return responseData;
}
    httpResponse.setContentType("text/html;charset=UTF-8");
    var responseData = common.getResponseData();
    var piId = httpRequest.getParameter("piId")
    var boxId = httpRequest.getParameter("boxId")
    var blId = httpRequest.getParameter("blId")
    var bookId = httpRequest.getParameter("bookId")
      var addSql = "";
      if(piId=="" && boxId=="" && blId=="" && bookId==""){
        addSql =" where 1=0 "
      }else{
        addSql+="where";
        if(piId!=""){
          addSql+="  sm.attribute2 like'%";
          addSql+=(piId+"%'");
          addSql+=" ";
        }
        else {
          addSql+=" 1=1";
        }
        if(boxId!=""){
          addSql+=" and  sm.attribute13 like'%";
          addSql+=(boxId+"%'");
          addSql+=" ";
        }
        if(blId!=""){
          addSql+=" and sm.attribute1 like'%";
          addSql+=(blId+"%'");
          addSql+=" ";
        }
        if(bookId!=""){
          addSql+=" and  sm.attribute12  like'%";
          addSql+=(bookId+"%'");
          addSql+=" ";
        }
      }
    logmsg("addSql=============="+addSql);
  // attribute2 pi号 attribute1 提单号 attribute13 集装箱号 attribute12 托书号
      var sql = " select rownum ,shipment_xid,parcel_zone,attribute12,attribute1,attribute13,shipment_name,servprov_xid, description,early_pickup_date,late_delivery_date from (SELECT shipment_xid    shipment_xid, "+
         " parcel_zone     parcel_zone, "+
         " sm.attribute12  attribute12, "+
         " sm.attribute1   attribute1, "+
         " sm.attribute13  attribute13, "+
         " shipment_name   shipment_name, "+
         " sv.servprov_xid servprov_xid, "+
         " ic.description  description, "+
         " orr.early_pickup_date early_pickup_date, "+
         " orr.late_delivery_date late_delivery_date "+
    " FROM shipment sm "+
    " left join icon ic "+
    "   on sm.user_defined2_icon_gid = ic.icon_gid "+
    " left join servprov sv "+
    "  on sm.servprov_gid = sv.servprov_gid " +
    "  left join order_movement om " +
    "    on om.shipment_gid = sm.shipment_gid " +
    "  left join order_release orr " +
    "    on orr.order_release_gid = om.order_release_gid " +  addSql   +
    "  and sm.attribute_number4 in (1,3) " +
    " order by shipment_xid,parcel_zone,sm.attribute12,sm.attribute1,sm.attribute13,shipment_name,sv.servprov_xid,ic.description) t ";

    logmsg("sql"+sql);

      var searchData = $.jdbcTemplate.queryForList(sql);
      responseData.setMessageType("success");
  responseData.setMessage("查询成功");
  responseData.setData(searchData);
  httpResponse.writer.print(common.toJson(responseData));

       logmsg("------------------searchData--------"+searchData)
  }
  httpHandlers.pidataGet.user = 'TRINA.PC'
  httpHandlers.pidataGet.path = '/pidata/get'


    httpHandlers.shipmentdetail = function($, httpRequest, httpResponse) {
      common.getResponseData = function() {
    var ResponseData = Java.type("logwire.web.service.ResponseData");
    var responseData = new ResponseData();
    return responseData;
  }
  httpResponse.setContentType("text/html;charset=UTF-8");
  var responseData = common.getResponseData();
  var shipment_xid = httpRequest.getParameter("id")
   var sql = " SELECT bsc.description bscdescription, "+
      " iess.description iessdescription, "+
      " iess.eventdate eventdate, "+
      " case "+
      "   when (iess.attribute18 is null or iess.attribute18 = 'ACT') and  bsc.description is not null then "+
      "    '实际' "+
     "   when bsc.description is null "+
      "   then null "+
      "   else "+
      "    '预计' "+
      " end aorb, "+
      " iess.attribute3 || iess.attribute4 || iess.attribute5 || iess.attribute6  abcd, "+
      " shipment_xid     shipment_xid, "+
      " parcel_zone     parcel_zone, "+
      " sm.attribute12  attribute12, "+
      " sm.attribute1   attribute1, "+
      " sm.attribute13  attribute13, "+
      " shipment_name   shipment_name, "+
      " sv.servprov_xid servprov_xid, "+
      " ic.description  description, "+
      " orr.early_pickup_date early_pickup_date, "+
      " orr.late_delivery_date late_delivery_date "+
  " FROM shipment sm "+
  " left join  ie_shipmentstatus iess "+
  "  on sm.shipment_gid = iess.shipment_gid " +
  " left join bs_status_code bsc "+
  "  on iess.status_code_gid = bsc.bs_status_code_gid "+
  " left join icon ic "+
  "   on sm.user_defined2_icon_gid = ic.icon_gid "+
  " left join servprov sv "+
  "  on sm.servprov_gid = sv.servprov_gid " +
  "  left join order_movement om " +
  "    on om.shipment_gid = sm.shipment_gid " +
  "  left join order_release orr " +
  "    on orr.order_release_gid = om.order_release_gid " +
  " where shipment_xid ='"+  shipment_xid  +"'"+
  " order by iess.eventdate desc ";
  logmsg("sql----------"+sql);

   var searchData = $.jdbcTemplate.queryForList(sql);

   responseData.setMessageType("success");
   responseData.setMessage("查询成功");
   responseData.setData(searchData);
   httpResponse.writer.print(common.toJson(responseData));
  }
  httpHandlers.shipmentdetail.user = 'TRINA.PC'
  httpHandlers.shipmentdetail.path = '/detail/get'
